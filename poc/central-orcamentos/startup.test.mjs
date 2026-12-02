import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { startCluster } from './cluster.mjs';
import { testCertificate } from './tls-test-helper.mjs';
import { createHostedPool, loadOnlineConfig, postgresConfig } from './online-config.mjs';
import { startOnline } from './server.mjs';

const env = {
    APP_ENV: 'homologation', DEPLOYMENT_TARGET: 'render', RENDER: 'true', RENDER_SERVICE_TYPE: 'web',
    RENDER_EXTERNAL_HOSTNAME: 'exemplo.onrender.com', RENDER_EXTERNAL_URL: 'https://exemplo.onrender.com', PORT: '10000',
    SUPABASE_URL: 'https://synthetic.example.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic',
    SUPABASE_AUDIENCE: 'authenticated', SUPABASE_JWT_ALGORITHMS: 'ES256',
    DATABASE_URL: 'postgresql://orc_app.synthetic:synthetic@db.example.invalid/postgres',
};
const listen = server => new Promise(resolve => server.listen(0, '0.0.0.0', () => resolve(server.address().port)));
const close = server => new Promise(resolve => server.close(resolve));

test('Valida as variaveis e os metadados oficiais sem aceitar origem ou TLS alternativos', () => {
    const config = loadOnlineConfig(env);
    assert.equal(config.origin, env.RENDER_EXTERNAL_URL);
    assert.equal(config.database.ssl.rejectUnauthorized, true);
    for (const [patch, stage, code] of [
        [{ RENDER: undefined }, 'metadados_render', 'RENDER_INVALIDO'],
        [{ RENDER_SERVICE_TYPE: 'pserv' }, 'metadados_render', 'RENDER_SERVICE_TYPE_INVALIDO'],
        [{ PORT: '' }, 'metadados_render', 'PORT_AUSENTE'],
        [{ RENDER_EXTERNAL_HOSTNAME: 'exemplo.invalid' }, 'metadados_render', 'RENDER_EXTERNAL_HOSTNAME_INVALIDO'],
        [{ RENDER_EXTERNAL_URL: 'http://exemplo.onrender.com' }, 'metadados_render', 'RENDER_EXTERNAL_URL_INVALIDA'],
        [{ RENDER_EXTERNAL_URL: 'https://outro.onrender.com' }, 'metadados_render', 'RENDER_ORIGEM_DIVERGENTE'],
        [{ PUBLIC_ORIGIN: 'https://outro.onrender.com' }, 'configuracao', 'PUBLIC_ORIGIN_DIVERGENTE'],
        [{ TRUSTED_PROXY_CIDRS: '127.0.0.1/32' }, 'configuracao', 'RENDER_PROXY_TLS_INCOMPATIVEL'],
        [{ SUPABASE_PUBLISHABLE_KEY: 'service_role_synthetic' }, 'configuracao', 'SUPABASE_PUBLISHABLE_KEY_INVALIDA'],
        [{ DATABASE_URL: env.DATABASE_URL + '?sslmode=no-verify' }, 'configuracao', 'DATABASE_URL_PARAMETRO_PROIBIDO'],
        [{ DATABASE_URL: env.DATABASE_URL.replace('orc_app.synthetic', 'postgres') }, 'configuracao', 'DATABASE_URL_ROLE_INVALIDA'],
    ]) assert.throws(() => loadOnlineConfig({ ...env, ...patch }), { stage, code });
});

async function expectStartupLog(overrides, stage, code) {
    await assert.rejects(promisify(execFile)(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
        env: { SystemRoot: process.env.SystemRoot, ...env, ...overrides }, windowsHide: true,
    }), error => {
        assert.equal(error.code, 1);
        assert.equal(error.stdout, '');
        assert.equal(error.stderr.trim(), JSON.stringify({ evento: 'INICIALIZACAO_RECUSADA', etapa: stage, codigo: code }));
        return true;
    });
}

test('Log de inicializacao contem apenas a etapa e o codigo, mesmo com valores privados invalidos', async () => {
    await expectStartupLog({ RENDER_EXTERNAL_URL: 'https://usuario:senha-sintetica@exemplo.onrender.com' }, 'metadados_render', 'RENDER_EXTERNAL_URL_INVALIDA');
    await expectStartupLog({ PG_CA_FILE: fileURLToPath(new URL('./ca privada inexistente.crt', import.meta.url)) }, 'ca_postgres', 'CA_ARQUIVO_AUSENTE');
});

test('Distingue TCP recusado de negociacao TLS recusada, sem fallback para texto puro', async () => {
    const endpoint = net.createServer(socket => socket.once('data', () => socket.end('N')));
    const port = await listen(endpoint), database = postgresConfig(`postgresql://orc_app:synthetic@127.0.0.1:${port}/postgres`);
    try {
        await assert.rejects(createHostedPool({ database }), { stage: 'tls_postgres', code: 'TLS_NEGOCIACAO_RECUSADA' });
    } finally { await close(endpoint); }
    await assert.rejects(createHostedPool({ database }), { stage: 'conexao_postgres', code: 'ECONNREFUSED' });
});

test('Startup com PostgreSQL TLS local: autenticacao, role, marcador e HTTP', { timeout: 90000 }, async t => {
    const [cert, otherCert] = await Promise.all([testCertificate(), testCertificate()]);
    const cluster = await startCluster(), admin = new pg.Pool({ connectionString: cluster.adminUrl });
    t.after(async () => { try { await admin.end(); } finally { await cluster.stop(); } });
    const runtimeUrl = new URL(cluster.adminUrl);
    runtimeUrl.username = 'orc_app'; runtimeUrl.password = 'local-test-only';
    const config = { database: postgresConfig(runtimeUrl.href), caFile: cert.certFile };
    await admin.query("CREATE ROLE orc_app LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'local-test-only'");
    for (const [name, value] of [['ssl', 'on'], ['ssl_cert_file', cert.certFile], ['ssl_key_file', cert.keyFile]]) {
        const sql = (await admin.query("SELECT format('ALTER SYSTEM SET %I = %L',$1::text,$2::text) AS sql", [name, value])).rows[0].sql;
        await admin.query(sql);
    }
    await admin.query('SELECT pg_reload_conf()');
    for (let i = 0; i < 20 && (await admin.query('SHOW ssl')).rows[0].ssl !== 'on'; i++) await delay(50);

    await t.test('CA incorreta ou password incorreto recebem codigos distintos', async () => {
        await assert.rejects(createHostedPool({ ...config, caFile: otherCert.certFile }), {
            stage: 'tls_postgres', code: 'DEPTH_ZERO_SELF_SIGNED_CERT',
        });
        const wrongPassword = new URL(runtimeUrl);
        wrongPassword.password = 'wrong-local-password';
        await assert.rejects(createHostedPool({ ...config, database: postgresConfig(wrongPassword.href) }), {
            stage: 'autenticacao_postgres', code: '28P01',
        });
    });
    await t.test('Role administrativa ou role operacional com privilegio excessivo continuam recusadas', async () => {
        await assert.rejects(createHostedPool({ ...config, database: postgresConfig(cluster.adminUrl) }), {
            stage: 'privilegios_postgres', code: 'ROLE_OPERACIONAL_INCORRETA',
        });
        await admin.query('ALTER ROLE orc_app CREATEROLE');
        try {
            await assert.rejects(createHostedPool(config), { stage: 'privilegios_postgres', code: 'PRIVILEGIOS_OPERACIONAIS_INVALIDOS' });
        } finally { await admin.query('ALTER ROLE orc_app NOCREATEROLE'); }
    });
    await t.test('Schema ausente ou marcador divergente impedem startup', async () => {
        await assert.rejects(createHostedPool(config), { stage: 'marcador_schema', code: 'SCHEMA_HOMOLOGACAO_NAO_PREPARADO' });
        await admin.query("CREATE SCHEMA orc; COMMENT ON SCHEMA orc IS 'outro-ambiente'");
        await assert.rejects(createHostedPool(config), { stage: 'marcador_schema', code: 'SCHEMA_HOMOLOGACAO_NAO_PREPARADO' });
        await admin.query("COMMENT ON SCHEMA orc IS 'mtz-homologation-synthetic-only-v1'");
    });
    await t.test('Porta ocupada gera erro sanitizado; porta livre inicializa o adaptador e o servidor', async () => {
        const occupied = net.createServer(), port = await listen(occupied);
        const online = { ...env, PORT: String(port), DATABASE_URL: runtimeUrl.href, PG_CA_FILE: cert.certFile };
        try { await assert.rejects(startOnline(online), { stage: 'servidor_http', code: 'EADDRINUSE' }); }
        finally { await close(occupied); }
        const app = await startOnline(online);
        try { assert.equal(app.server.listening, true); }
        finally { await app.stop(); }
    });
});
