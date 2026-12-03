import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createService, canonical } from './service.mjs';
import { startCluster } from './cluster.mjs';
import { bootstrap, dto, ids } from './fixture.mjs';

const issuer = 'https://auth.example.invalid/auth/v1';
const actor = name => ({ issuer, subject: 'synthetic-' + name });
const tenant = ids.A;
const create = (operation = 'perf:create', id = 'perf', revision = 0) => ({ tipo: 'proposta.criar.v1',
    operacaoId: operation, revisaoEsperada: revision, dadosTexto: canonical(dto(id)) });

async function database(t) {
    const cluster = await startCluster();
    let db;
    t.after(async () => {
        try { await db?.pool.end(); await db?.owner.end(); } finally { await cluster.stop(); }
    });
    db = await bootstrap(cluster.adminUrl, issuer);
    return db;
}
function wrapPool(pool, observe) {
    return { connect: async () => {
        const client = await pool.connect();
        return { query: (...args) => observe(client, args), release: (...args) => client.release(...args) };
    } };
}

test('Leitura e recuperacao usam uma versao confirmada mesmo com a linha bloqueada por outro escritor', async t => {
    const db = await database(t), service = createService(db.pool);
    await service.execute(actor('alice'), tenant, create());
    const lock = await db.owner.connect();
    try {
        await lock.query('BEGIN');
        await lock.query('SELECT revision FROM orc.state WHERE tenant_id=$1 FOR UPDATE', [tenant]);
        const pending = Promise.all([
            service.read(actor('bob'), tenant),
            service.recover(actor('alice'), tenant, 'perf:create'),
        ]);
        const result = await Promise.race([pending, delay(2500, null, { ref: false })]);
        assert.ok(result, 'Leituras nao devem aguardar o lock do estado');
        assert.equal(result[0].revisao, 1);
        assert.equal(result[1].recibo.revisao, 1);
    } finally { await lock.query('ROLLBACK').finally(() => lock.release()); }
    await assert.rejects(service.read(actor('denied'), tenant), { status: 403 });
    await assert.rejects(service.recover(actor('bob'), tenant, 'perf:create'), { status: 404 });
});

test('Duas execucoes que leram a mesma base idempotente usam o mesmo recibo', async t => {
    const db = await database(t);
    let arrived = 0, release;
    const gate = new Promise(resolve => { release = resolve; });
    const pool = wrapPool(db.pool, async (client, args) => {
        if (args[0].startsWith('WITH updated AS (UPDATE')) {
            if (++arrived === 2) release();
            assert.equal(await Promise.race([gate.then(() => true), delay(7000, false, { ref: false })]), true, 'Os dois comandos devem chegar ao UPDATE');
        }
        return client.query(...args);
    });
    const service = createService(pool), payload = create();
    const [one, two] = await Promise.all([service.execute(actor('alice'), tenant, payload), service.execute(actor('alice'), tenant, payload)]);
    assert.equal(arrived, 2);
    assert.deepEqual([one.codigo, two.codigo].sort(), ['COMMIT_CONFIRMADO', 'OPERACAO_JA_CONCLUIDA']);
    assert.deepEqual(one.recibo, two.recibo);
    assert.equal((await service.read(actor('alice'), tenant)).revisao, 1);
    await assert.rejects(service.execute(actor('bob'), tenant, payload), { status: 409, code: 'IDEMPOTENCIA_CONFLITANTE' });
});

test('Violacao SQL no recibo desfaz estado, journal e auditoria; integridade do historico continua obrigatoria', async t => {
    const db = await database(t), service = createService(db.pool);
    await db.owner.query("ALTER TABLE orc.receipts ADD CONSTRAINT rejeitar_recibo_teste CHECK (operation_id <> 'perf:rollback')");
    await assert.rejects(service.execute(actor('alice'), tenant, create('perf:rollback')), { code: '23514', constraint: 'rejeitar_recibo_teste' });
    const counts = (await db.owner.query('SELECT ARRAY[(SELECT count(*)::int FROM orc.journal),(SELECT count(*)::int FROM orc.audit),(SELECT count(*)::int FROM orc.receipts)] AS total')).rows[0];
    assert.deepEqual(counts.total, [0, 0, 0]);
    assert.equal((await service.read(actor('alice'), tenant)).revisao, 0);
    await service.execute(actor('alice'), tenant, create());
    await db.owner.query("UPDATE orc.audit SET evidence='{}' WHERE operation_id='perf:create'");
    await assert.rejects(service.read(actor('alice'), tenant), { status: 409, code: 'PREFIXO_INVALIDO' });
    await assert.rejects(service.recover(actor('alice'), tenant, 'perf:create'), { status: 409, code: 'PREFIXO_INVALIDO' });
});

async function baseline() {
    const revision = '2ab51293771b3546245cb91e21e848d29ea30cf5';
    const project = fileURLToPath(new URL('../../', import.meta.url));
    const required = createRequire(import.meta.url);
    let source = execFileSync('git', ['show', revision + ':poc/central-orcamentos/service.mjs'], { cwd: project, encoding: 'utf8' });
    source = source.replace("from 'pg'", 'from ' + JSON.stringify(pathToFileURL(required.resolve('pg')).href));
    for (const file of ['legacy-state-codec.mjs', 'proposal-command-kernels.mjs']) {
        const relative = '../../assets/js/core/' + file;
        source = source.replace('from \'' + relative + '\'', 'from ' + JSON.stringify(new URL(relative, import.meta.url).href));
    }
    return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).createService;
}

test('Comparacao opcional com o commit anterior e 120 ms simulados por ida ao banco', { skip: process.env.MTZ_COMPARE_SQL !== '1', timeout: 90000 }, async t => {
    const measurements = {};
    for (const [label, serviceFactory] of [['antes', await baseline()], ['depois', createService]]) {
        const db = await database(t);
        let calls, lockStart, lockMs;
        const pool = wrapPool(db.pool, async (client, args) => {
            calls++;
            await delay(60);
            const result = await client.query(...args), now = performance.now();
            if (args[0].includes('FOR SHARE OF s') || args[0].includes('FOR UPDATE OF s') || args[0].startsWith('WITH updated AS (UPDATE')) lockStart = now;
            if (args[0] === 'COMMIT' && lockStart !== null) lockMs = Math.round(now - lockStart);
            await delay(60);
            return result;
        });
        const service = serviceFactory(pool), scenarios = [
            ['consultar', () => service.read(actor('alice'), tenant)],
            ['gravar', () => service.execute(actor('alice'), tenant, create())],
            ['recuperar', () => service.recover(actor('alice'), tenant, 'perf:create')],
        ];
        measurements[label] = {};
        for (const [kind, run] of scenarios) {
            calls = 0; lockStart = null; lockMs = 0;
            const start = performance.now(), result = await run();
            measurements[label][kind] = { consultas: calls, totalMs: Math.round(performance.now() - start), lockMs };
            assert.equal(result.ok, true);
        }
    }
    for (const [kind, before, after] of [['consultar', 10, 5], ['gravar', 15, 6], ['recuperar', 11, 5]]) {
        assert.equal(measurements.antes[kind].consultas, before);
        assert.equal(measurements.depois[kind].consultas, after);
    }
    assert.equal(measurements.depois.consultar.lockMs, 0);
    assert.equal(measurements.depois.recuperar.lockMs, 0);
    t.diagnostic(JSON.stringify({ atrasoSimuladoMs: 120, ...measurements }));
});
