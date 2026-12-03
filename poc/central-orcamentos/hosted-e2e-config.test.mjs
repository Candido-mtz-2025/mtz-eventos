import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readHostedOptions, parseHostedCredentials, requestId, operationId } from './hosted-e2e-config.mjs';

const origin = 'https://synthetic-hml.onrender.com';
const first = { email: 'one@example.invalid', password: 'synthetic-placeholder' };

test('Exige modo explicito e origem HTTPS nativa do Render sem caminhos ou credenciais', () => {
    assert.deepEqual(readHostedOptions(['--read-only'], { MTZ_HML_ORIGIN: origin }), { origin, write: false, screenshots: false });
    assert.deepEqual(readHostedOptions(['--write-synthetic'], { MTZ_HML_ORIGIN: origin + '/', MTZ_HML_SCREENSHOTS: 'yes' }), { origin, write: true, screenshots: true });
    assert.throws(() => readHostedOptions([], { MTZ_HML_ORIGIN: origin }), /MODO_EXPLICITO_NECESSARIO/);
    for (const url of ['https://owner.github.io', 'https://127.0.0.1', 'http://synthetic-hml.onrender.com',
        origin + '/other', origin + '?test=yes', 'https://name:password@synthetic-hml.onrender.com', 'https://synthetic-hml.onrender.com:1234']) {
        assert.throws(() => readHostedOptions(['--write-synthetic'], { MTZ_HML_ORIGIN: url }), /ORIGEM_HOMOLOGACAO_INVALIDA/);
    }
});

test('Aceita contas independentes, recusa duplicatas e nunca imprime o JSON invalido', () => {
    assert.deepEqual(parseHostedCredentials(JSON.stringify({ A2: first })), { A2: first });
    assert.throws(() => parseHostedCredentials(JSON.stringify({ A1: first, B1: { ...first, email: first.email.toUpperCase() } })), /CONTAS_REPETIDAS/);
    for (const input of ['CANARY_PRIVADO', '{"ADMIN":"CANARY_PRIVADO"}', '{"A1":null}']) {
        assert.throws(() => parseHostedCredentials(input), { message: 'CREDENCIAIS_JSON_INVALIDAS' });
    }
});

test('Somente identificadores UUID e operacoes centrais podem entrar na correlacao', () => {
    const fixture = '12345678-1111-2222-3333-123456789abc';
    assert.equal(requestId(fixture), fixture);
    assert.equal(operationId('central:' + fixture), 'central:' + fixture);
    assert.equal(requestId('private-canary'), null);
    assert.equal(operationId('central:private-canary'), null);
    assert.equal(operationId(fixture), null);
});

test('CLI sem modo ou com origem proibida para antes de carregar Playwright ou acessar a rede', () => {
    const script = fileURLToPath(new URL('./hosted-e2e.mjs', import.meta.url));
    const run = (args, origin) => spawnSync(process.execPath, [script, ...args], {
        env: { SystemRoot: process.env.SystemRoot, MTZ_HML_ORIGIN: origin, MTZ_HML_CREDENTIALS_JSON: 'CANARY_PRIVADO' }, encoding: 'utf8',
    });
    assert.equal(run(['--help'], origin).status, 0);
    assert.equal(run([], origin).stderr.trim(), '{"codigo":"MODO_EXPLICITO_NECESSARIO"}');
    const rejected = run(['--write-synthetic'], 'https://private-canary.github.io/');
    assert.equal(rejected.status, 2);
    assert.equal(rejected.stderr.trim(), '{"codigo":"ORIGEM_HOMOLOGACAO_INVALIDA"}');
});
