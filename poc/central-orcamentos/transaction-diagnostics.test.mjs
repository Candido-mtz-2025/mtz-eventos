import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHttpServer } from './http.mjs';
import { createService } from './service.mjs';
import { startCluster } from './cluster.mjs';
import { bootstrap, canonical, dto, ids } from './fixture.mjs';

const origin = 'https://hml.example.invalid', issuer = 'https://auth.example.invalid/auth/v1';
const create = { tipo: 'proposta.criar.v1', operacaoId: 'diag:create', revisaoEsperada: 0, dadosTexto: canonical(dto('diag')) };
const edit = suffix => ({ tipo: 'proposta.editar.v1', operacaoId: 'diag:' + suffix, revisaoEsperada: 1,
    dadosTexto: canonical({ propostaReferencia: 'proposta:' + encodeURIComponent(JSON.stringify(['string', 'diag'])),
        campos: { evento: { nome: 'Edicao sintetica ' + suffix } }, itens: [{ indiceOrigem: 0 }], gerencial: dto().gerencial }) });

async function start(t, pool) {
    const logs = [], service = createService(pool);
    const sessions = { user: async token => ({ issuer, subject: token === 'local-a' ? 'synthetic-alice' : 'synthetic-bob' }) };
    const server = createHttpServer({ service, sessions, config: { mode: 'online', renderEdge: true, origin }, logger: entry => logs.push(entry) });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    return { service, logs, send: (command, token = 'local-a') => new Promise((resolve, reject) => {
        const req = http.request({ hostname: '127.0.0.1', port: server.address().port, method: 'POST',
            path: '/api/companies/' + ids.A + '/commands',
            headers: { Host: new URL(origin).host, Origin: origin, Authorization: 'Bearer ' + token,
                'Content-Type': 'application/json', 'X-Request-Id': 'client-canary' } }, res => {
            const chunks = [];
            res.on('data', chunk => chunks.push(chunk));
            res.on('error', reject);
            res.on('end', () => resolve({ status: res.statusCode, requestId: res.headers['x-request-id'], body: JSON.parse(Buffer.concat(chunks)) }));
        });
        req.on('error', reject);
        req.end(JSON.stringify(command));
    }) };
}
function logFor(logs, response) {
    assert.match(response.requestId, /^[0-9a-f-]{36}$/);
    const entry = logs.find(row => row.requestId === response.requestId);
    assert.ok(entry);
    assert.equal(entry.status, response.status);
    assert.doesNotMatch(JSON.stringify(entry), /client-canary|local-a|private-canary|SECRET|[Cc]liente ficticio|diag:|postgresql|Bearer/);
    return entry;
}

test('503 na abertura da conexao: mesmo Request ID, codigo sanitizado e sem SQL executado', async t => {
    let error = Object.assign(new Error('postgresql://private-canary'), { code: 'ECONNRESET' });
    const { logs, send } = await start(t, { connect: async () => { throw error; } });
    const first = await send(create);
    assert.equal(first.status, 503);
    assert.deepEqual(first.body, { ok: false, codigo: 'OPERACAO_NAO_CONFIRMADA' });
    const firstLog = logFor(logs, first);
    assert.deepEqual(firstLog.transacao, { duracoesMs: { conexao_pool: firstLog.transacao.duracoesMs.conexao_pool },
        commit: 'nao_solicitado', rollback: 'nao_executado', etapa: 'conexao_pool', sqlState: null, codigoConexao: 'ECONNRESET' });
    error = Object.assign(new Error('private-canary'), { code: 'SECRET'.slice(0, 5) });
    const second = await send(create);
    assert.equal(second.status, 503);
    const safe = logFor(logs, second).transacao;
    assert.equal(safe.sqlState, null);
    assert.equal(safe.codigoConexao, null);
    assert.doesNotMatch(JSON.stringify(safe), /SECRE/);
});

test('Bloqueio real no PostgreSQL distingue timeout 503 de conflito de revisao 409', { timeout: 45000 }, async t => {
    const cluster = await startCluster();
    let db;
    t.after(async () => { try { await db?.pool.end(); await db?.owner.end(); } finally { await cluster.stop(); } });
    db = await bootstrap(cluster.adminUrl, issuer);
    const { logs, send, service } = await start(t, db.pool);
    assert.equal((await send(create)).status, 200);
    const locker = await db.owner.connect();
    try {
        await locker.query('BEGIN');
        await locker.query('SELECT revision FROM orc.state WHERE tenant_id=$1 FOR UPDATE', [ids.A]);
        const timedOut = await send(edit('timeout'));
        assert.equal(timedOut.status, 503);
        assert.deepEqual(timedOut.body, { ok: false, codigo: 'OPERACAO_NAO_CONFIRMADA' });
        const diagnosis = logFor(logs, timedOut).transacao;
        assert.equal(diagnosis.etapa, 'gravacao_atomica');
        assert.equal(diagnosis.sqlState, '55P03');
        assert.equal(diagnosis.commit, 'nao_solicitado');
        assert.equal(diagnosis.rollback, 'confirmado');
        assert.ok(diagnosis.duracoesMs.gravacao_atomica >= 4500);
    } finally { await locker.query('ROLLBACK').finally(() => locker.release()); }
    const saved = async () => (await db.owner.query('SELECT operation_id FROM orc.journal ORDER BY revision')).rows.map(row => row.operation_id);
    assert.deepEqual(await saved(), ['diag:create']);
    const results = await Promise.all([send(edit('a')), send(edit('b'), 'local-b')]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    const conflict = results.find(r => r.status === 409);
    assert.equal(conflict.body.codigo, 'CONFLITO_REVISAO');
    assert.equal(logFor(logs, conflict).transacao, undefined);
    assert.equal((await service.read({ issuer, subject: 'synthetic-alice' }, ids.A)).revisao, 2);
    const accepted = results[0].status === 200 ? 'diag:a' : 'diag:b';
    assert.deepEqual(await saved(), ['diag:create', accepted]);
    await t.test('Erro no COMMIT continua sem confirmacao, sem expor a mensagem', async sub => {
        const broken = await start(sub, { connect: async () => {
            const client = await db.pool.connect();
            return {
                query: async (...args) => {
                    if (args[0] === 'COMMIT') throw Object.assign(new Error('private-canary'), { code: 'ECONNRESET' });
                    return client.query(...args);
                },
                release: () => client.release(),
            };
        } });
        const response = await broken.send({ ...edit('commit'), revisaoEsperada: 2 });
        assert.equal(response.status, 503);
        const diagnosis = logFor(broken.logs, response).transacao;
        assert.equal(diagnosis.etapa, 'commit');
        assert.equal(diagnosis.commit, 'sem_confirmacao');
        assert.equal(diagnosis.rollback, 'confirmado');
        assert.equal(diagnosis.codigoConexao, 'ECONNRESET');
        assert.deepEqual(await saved(), ['diag:create', accepted]);
    });
});
