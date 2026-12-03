import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHttpServer } from './http.mjs';
import { testCertificate } from './tls-test-helper.mjs';

test('Empresa sem politica ve um aviso no desktop e celular sem carregar escrita ou calculador', { timeout: 45000 }, async t => {
    const { chromium } = createRequire(import.meta.url)(process.env.MTZ_PLAYWRIGHT || 'playwright');
    const tls = await testCertificate(), config = { mode: 'online' };
    const identity = { issuer: 'https://auth.example.invalid/auth/v1', subject: 'local-browser-user' };
    const sessions = { user: async () => identity };
    const calls = { state: 0, write: 0 };
    const service = {
        me: async () => ({ usuario: identity.subject, empresas: [{ id: '22222222-2222-4222-8222-222222222222',
            name: 'Empresa ficticia B', policy: null, permissions: ['ler_propostas', 'criar_proposta', 'editar_proposta'] }] }),
        read: async () => { calls.state++; },
        execute: async () => { calls.write++; },
    };
    const server = createHttpServer({ service, sessions, config, tls });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    config.origin = 'https://127.0.0.1:' + server.address().port;
    t.after(() => new Promise(resolve => server.close(resolve)));
    const browser = await chromium.launch({ headless: true, executablePath: process.env.MTZ_CHROME });
    t.after(() => browser.close());
    // The self-signed certificate and this browser profile are used only on loopback.
    const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });
    await context.route('**/*', route => new URL(route.request().url()).origin === config.origin ? route.continue() : route.abort());
    await context.addCookies([{ name: '__Host-central_session', value: 'local-session-fixture',
        url: config.origin, secure: true, httpOnly: true, sameSite: 'Strict' }]);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', () => errors.push('JS'));
    await page.goto(config.origin);
    const notice = page.getByRole('alert');
    await notice.waitFor({ state: 'visible' });
    for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 840 });
        assert.match(await notice.innerText(), /esta empresa ainda n.o tem uma pol.tica de c.lculo compat.vel/i);
        const area = await notice.boundingBox();
        assert.ok(area && area.x >= 0 && area.x + area.width <= width && area.y >= 0 && area.y + area.height <= 840);
    }
    assert.equal(await page.locator('#appArea').isVisible(), false);
    assert.equal(await page.locator('#appArea').evaluate(el => el.inert), true);
    assert.equal(await page.locator('[data-action="salvarProposta"]:visible').count(), 0);
    assert.equal(await page.evaluate(() => typeof window.calcularFechamentoGerencialProposta), 'undefined');
    assert.deepEqual(calls, { state: 0, write: 0 });
    assert.deepEqual(errors, []);
    await context.close();
});
