import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonical, dto, ids } from './fixture.mjs';
import { readHostedOptions, parseHostedCredentials, requestId, operationId } from './hosted-e2e-config.mjs';

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
    console.log('node hosted-e2e.mjs (--read-only | --write-synthetic). Configure MTZ_HML_ORIGIN e injete o JSON de credenciais por segredo de ambiente ou stdin.');
    process.exit(0);
}
let options;
try { options = readHostedOptions(args, process.env); }
catch (error) { console.error(JSON.stringify({ codigo: error.message })); process.exit(2); }
const base = options.origin;
const nonce = randomUUID().slice(0, 8), marker = `TESTE AUTOMATIZADO ${nonce}`;
const accessNames = ['__Host-central_session', '__Host-central_refresh'];
const reportFile = fileURLToPath(new URL('./reports/hosted-e2e/' + nonce + '.json', import.meta.url));
const expectedPerms = ['criar_proposta', 'editar_proposta', 'ler_aplicativo', 'ler_propostas'];
const log = { marker, origin: base, escritaSintetica: options.write, results: [], auth: {}, network: {}, browser: {}, commands: [], snapshots: [] };
const users = {};
const saveStatus = /^(Salvo com sucesso|Conflito de revisao|Nao confirmado)/;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
class CheckError extends Error {}
const requireCheck = (condition, code) => { if (!condition) throw new CheckError(code); };
const cleanError = error => error instanceof CheckError ? error.message : error?.name === 'TimeoutError' ? 'TEMPO_ESGOTADO' : 'FALHA_NAO_CLASSIFICADA';
const allowedCodes = new Set(['COMMIT_CONFIRMADO', 'CONFLITO_REVISAO', 'POLITICA_EMPRESA_NAO_SUPORTADA', 'PERMISSAO_NEGADA',
    'SESSAO_ENCERRADA', 'SESSAO_RECUSADA', 'SESSAO_EXPIRADA', 'NAO_AUTENTICADO', 'SEM_VINCULO_AUTORIZADO', 'COMANDO_INVALIDO',
    'LOGIN_RECUSADO', 'LIMITE_DE_REQUISICOES', 'LOGOUT_PROVEDOR_NAO_CONFIRMADO', 'OPERACAO_NAO_CONFIRMADA']);
const statusCode = code => allowedCodes.has(code) ? code : null;
function bump(group, category) { group[category] = (group[category] || 0) + 1; }
async function credentials() {
    let raw = process.env.MTZ_HML_CREDENTIALS_JSON;
    delete process.env.MTZ_HML_CREDENTIALS_JSON;
    if (raw === undefined) {
        requireCheck(!process.stdin.isTTY, 'INJETAR_CREDENCIAIS_FORA_DO_TERMINAL');
        raw = '';
        process.stdin.setEncoding('utf8');
        for await (const chunk of process.stdin) {
            raw += chunk;
            requireCheck(raw.length <= 16000, 'CREDENCIAIS_JSON_INVALIDAS');
        }
    }
    try { return parseHostedCredentials(raw); }
    catch (error) { throw new CheckError(error.message); }
}
async function check(name, ready, run) {
    if (!ready) { log.results.push({ name, status: 'BLOQUEADO', code: 'PRE_REQUISITO_NAO_CONFIRMADO' }); return false; }
    try {
        const evidence = await run(); log.results.push({ name, status: 'APROVADO', evidence }); return true;
    } catch (error) { log.results.push({ name, status: 'REPROVADO', code: cleanError(error) }); return false; }
}
const writeCheck = (name, ready, run) => options.write ? check(name, ready, run) :
    (log.results.push({ name, status: 'NAO_EXECUTADO', code: 'MODO_SEM_GRAVACAO' }), false);
const statePath = company => `/api/companies/${ids[company]}/state`;
const commandsPath = company => `/api/companies/${ids[company]}/commands`;
const attempt = name => `online:hml:${nonce}:${name}`;
const deniedTestData = suffix => {
    const data = dto(`auto-${suffix}-${nonce}`);
    data.campos.clienteManual.nome = marker + ' ' + suffix;
    data.campos.evento.nome = marker + ' ' + suffix;
    return canonical(data);
};
function routeKind(value) {
    const url = new URL(value);
    if (url.origin !== base) return url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'cdn.jsdelivr.net' ? 'cdn' : 'externa';
    if (url.pathname === '/api/me') return 'me';
    if (/^\/api\/auth\/(login|logout|refresh)$/.test(url.pathname)) return url.pathname.split('/').at(-1);
    if (/^\/api\/companies\/[^/]+\/(state|commands)$/.test(url.pathname)) return url.pathname.split('/').at(-1);
    if (url.pathname.startsWith('/api/')) return 'api';
    if (url.pathname.endsWith('.js') || url.pathname.endsWith('.mjs')) return 'script';
    if (url.pathname.endsWith('.css')) return 'css';
    if (url.pathname === '/') return 'pagina';
    return 'recurso';
}
function monitor(page) {
    page.on('response', res => {
        const kind = routeKind(res.url()), status = res.status();
        if (status >= 400 || ['pagina', 'login', 'logout', 'me', 'state', 'commands', 'refresh'].includes(kind)) bump(log.network, kind + ':' + status);
    });
    page.on('requestfailed', req => {
        const kind = routeKind(req.url()), aborted = req.failure()?.errorText === 'net::ERR_ABORTED';
        bump(log.network, kind + (aborted ? ':cancelada' : ':falha_transporte'));
    });
    page.on('pageerror', () => bump(log.browser, 'erro_js_nao_tratado'));
    page.on('console', evt => {
        if (evt.type() !== 'warning' && evt.type() !== 'error') return;
        const line = evt.text().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const category = /nao mapead|sem funcao mapeada/i.test(line) ? 'auditor_acoes' : /content security policy/i.test(line) ? 'csp'
            : /failed to load resource/i.test(line) ? 'requisicao_http' : evt.type() === 'error' ? 'outro_erro' : 'outro_aviso';
        bump(log.browser, category);
    });
}
async function api(user, endpoint, data) {
    const method = data === undefined ? 'GET' : 'POST';
    const response = await user.context.request.fetch(base + endpoint, {
        method, ...(method === 'POST' && { headers: { Origin: base }, data }), maxRedirects: 0, timeout: 20000,
    });
    try {
        const status = response.status();
        bump(log.network, 'teste_' + routeKind(base + endpoint) + ':' + status);
        let body;
        try { body = await response.json(); } catch { body = {}; }
        const outcome = { status, body, code: statusCode(body.codigo) };
        if (routeKind(base + endpoint) === 'commands') log.commands.push({ conta: user.label, empresa: endpoint === commandsPath('A') ? 'A' : 'B',
            http: status, code: outcome.code, requestId: requestId(response.headers()['x-request-id']), horarioUtc: new Date().toISOString() });
        return outcome;
    } finally { await response.dispose(); }
}
async function readOwn(user) {
    const response = await api(user, statePath(user.company));
    requireCheck(response.status === 200 && Number.isSafeInteger(response.body.revisao) && typeof response.body.snapshotTexto === 'string', 'LEITURA_PROPRIA_RECUSADA_HTTP_' + response.status);
    const proposals = JSON.parse(response.body.snapshotTexto).propostas;
    return { revision: response.body.revisao, records: proposals.filter(p => p.cliente?.nome === marker) };
}
const findTest = state => {
    requireCheck(state.records.length === 1, 'REGISTRO_SINTETICO_NAO_UNICO');
    return state.records[0];
};
const pageStatus = page => page.locator('#centralEstado').textContent();
const readyA = page => page.waitForFunction(() => /^Base central SQL confirmada/.test(document.getElementById('centralEstado')?.textContent || ''), null, { timeout: 55000 });
async function openTest(user, refresh = true) {
    const page = user.page;
    if (refresh) {
        await page.locator('#centralAtualizar').click();
        await page.waitForFunction(() => /^Lista atualizada/.test(document.getElementById('centralEstado')?.textContent || ''));
    }
    await page.locator('#propostasSubtabLista').click();
    const row = page.locator('#propostasPainelLista tr[data-proposta-id]').filter({ has: page.getByRole('cell', { name: marker, exact: true }) });
    await row.locator('[data-action=editarProposta]').click();
}
async function editEvent(user, value) {
    const page = user.page;
    await page.locator('#propostaFormTabComercial').click();
    if (await page.locator('#propRevisaoCalculoHistorico').isVisible()) await page.locator('#propRevisaoCalculoHistorico').click();
    await page.locator('#propostaFormTabEvento').click();
    await page.locator('#propEventoNome').fill(value);
}
async function save(user) {
    const page = user.page;
    await page.evaluate(() => document.activeElement?.blur());
    const [response] = await Promise.all([
        page.waitForResponse(res => res.url() === base + commandsPath('A') && res.request().method() === 'POST', { timeout: 28000 }),
        page.locator('[data-action="salvarProposta"]:visible').first().click(),
    ]);
    const result = await response.json().catch(() => ({}));
    let operation;
    try { operation = operationId(response.request().postDataJSON()?.operacaoId); } catch {}
    const outcome = { conta: user.label, http: response.status(), code: statusCode(result.codigo),
        requestId: requestId(await response.headerValue('x-request-id')), operationId: operation || null, horarioUtc: new Date().toISOString() };
    log.commands.push(outcome);
    await page.waitForFunction(regex => new RegExp(regex).test(document.getElementById('centralEstado')?.textContent || ''), saveStatus.source, { timeout: 22000 });
    return outcome;
}

let browser;
try {
    const input = await credentials();
    for (const key of ['DEBUG', 'PWDEBUG', 'NODE_DEBUG', 'NODE_DEBUG_NATIVE']) delete process.env[key];
    const { chromium } = await import('playwright');
    browser = await chromium.launch({ headless: true, executablePath: process.env.MTZ_CHROME });
    async function login(user, input) {
        const page = user.page;
        await page.locator('#centralEmail').fill(input.email);
        try { await page.locator('#centralPassword').fill(input.password); }
        finally { input.password = ''; }
        const [response] = await Promise.all([
            page.waitForResponse(res => res.url() === base + '/api/auth/login' && res.request().method() === 'POST'),
            page.locator('#centralLogin button[type=submit]').click(),
        ]);
        const http = response.status();
        const code = statusCode((await response.json().catch(() => ({}))).codigo);
        user.hasSession = http === 200;
        if (user.hasSession) {
            const cookies = (await user.context.cookies(base)).filter(c => accessNames.includes(c.name));
            requireCheck(cookies.length === 2 && cookies.every(c => c.secure && c.httpOnly && c.sameSite === 'Strict' && c.path === '/'), 'COOKIE_SESSAO_INESPERADO');
            user.logged = true;
        }
        return { http, code };
    }
    async function authUser(label, account) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        context.setDefaultTimeout(18000);
        const page = await context.newPage(); monitor(page);
        const user = users[label] = { context, page, label, company: label[0], logged: false };
        log.auth[label] = {};
        await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 85000 });
        requireCheck(new URL(page.url()).origin === base, 'ORIGEM_DIVERGENTE');
        requireCheck(await page.locator('meta[name="mtz-central"][content="online-homologacao-v1"]').count() === 1, 'DESTINO_NAO_E_HOMOLOGACAO');
        const result = await login(user, account);
        log.auth[label].tentativa = result;
        requireCheck(result.http === 200, 'LOGIN_HTTP_' + result.http + '_' + (result.code || 'SEM_CODIGO'));
        return { http: result.http, cookiesSeguros: true };
    }
    for (const label of ['A2', 'A1', 'B1']) {
        try { await check('Login independente ' + label, input[label], () => authUser(label, input[label])); }
        finally { delete input[label]; }
    }
    const a = users.A1, b = users.A2, c = users.B1;
    for (const [label, user] of Object.entries(users)) {
        if (!user.logged) continue;
        try {
            const own = await api(user, '/api/me');
            const company = own.body.empresas?.[0];
            requireCheck(own.status === 200 && typeof own.body.usuario === 'string' && own.body.empresas?.length === 1
                && company?.id === ids[user.company] && company?.name === 'Empresa ficticia ' + user.company
                && company?.policy === (user.company === 'A' ? 'mtz-gerencial-v2-20:1' : null), 'VINCULO_OU_POLITICA_DIVERGENTE');
            requireCheck(JSON.stringify([...company.permissions].sort()) === JSON.stringify(expectedPerms), 'PERMISSOES_DIVERGENTES');
            user.binding = own.body.usuario;
            log.auth[label].vinculo = user.company;
        } catch (error) { log.auth[label].vinculoFalhou = cleanError(error); }
    }
    await check('Vinculos 2+1, permissoes e contas distintas', a?.binding && b?.binding && c?.binding, async () => {
        requireCheck(new Set([a.binding, b.binding, c.binding]).size === 3, 'IDENTIDADES_NAO_DISTINTAS');
        return { A: 2, B: 1, identidadesDistintas: true };
    });
    await Promise.all([a, b].map(async u => {
        if (!u?.binding) return;
        try { await readyA(u.page); u.ready = true; } catch (error) { u.readyFault = cleanError(error); }
    }));
    await check('Interface de Orcamentos ativa nas duas sessoes A', a?.binding && b?.binding, async () => {
        requireCheck(a.ready && b.ready, 'INTERFACE_A_NAO_INICIALIZADA');
        return { sessoesAtivas: 2 };
    });
    let startRevision, originalId;
    const created = await writeCheck('A1 cria um orcamento ficticio e recebe confirmacao', a?.ready, async () => {
        const before = await readOwn(a); startRevision = before.revision;
        requireCheck(before.records.length === 0, 'MARCADOR_JA_EXISTENTE');
        const page = a.page;
        await page.locator('#propostaFormTabCliente').click();
        await page.locator('#propClienteNome').fill(marker);
        await page.locator('#propClienteTelefone').fill('00000000');
        await page.locator('#propostaFormTabEvento').click();
        await page.locator('#propEventoNome').fill(marker + ' inicial');
        await page.locator('#propDataEvento').fill(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
        await page.locator('#propostaFormTabItens').click();
        await page.locator('#propBtnAdicionarItem').click();
        await page.locator('.prop-item-descricao').first().fill('Estrutura ficticia de teste automatizado');
        await page.locator('.prop-item-unitario').first().fill('1000');
        const result = await save(a);
        requireCheck(result.http === 200 && result.code === 'COMMIT_CONFIRMADO', `CRIACAO_HTTP_${result.http}_${result.code || 'SEM_CODIGO'}`);
        const after = await readOwn(a), saved = findTest(after);
        originalId = saved.id;
        requireCheck(after.revision === startRevision + 1 && saved.evento?.nome === marker + ' inicial', 'CRIACAO_NAO_CONFERIU_NO_SQL');
        return { ...result, revisaoAntes: before.revision, revisaoDepois: after.revision };
    });
    await writeCheck('A1 recupera o mesmo orcamento apos recarga', created, async () => {
        await a.page.reload({ waitUntil: 'domcontentloaded' }); await readyA(a.page);
        await openTest(a, false); await a.page.locator('#propostaFormTabEvento').click();
        requireCheck(await a.page.locator('#propEventoNome').inputValue() === marker + ' inicial' && findTest(await readOwn(a)).id === originalId, 'RECARGA_NAO_PRESERVOU_ORCAMENTO');
        return { registroOriginal: true };
    });
    const edited = await writeCheck('A2 encontra e edita o mesmo orcamento', created && b?.ready && b.binding !== a.binding, async () => {
        await openTest(b); await b.page.locator('#propostaFormTabEvento').click();
        requireCheck(await b.page.locator('#propEventoNome').inputValue() === marker + ' inicial', 'A2_NAO_ENCONTROU_VALOR_ORIGINAL');
        await editEvent(b, marker + ' editado pela A2');
        const result = await save(b);
        requireCheck(result.http === 200 && result.code === 'COMMIT_CONFIRMADO', `EDICAO_HTTP_${result.http}_${result.code || 'SEM_CODIGO'}`);
        const shared = await readOwn(a), saved = findTest(shared);
        requireCheck(shared.revision === startRevision + 2 && saved.id === originalId && saved.evento?.nome === marker + ' editado pela A2', 'EDICAO_NAO_COMPARTILHADA');
        return { ...result, revisao: shared.revision };
    });
    await writeCheck('Concorrencia: uma edicao confirma e a outra nao sobrescreve', edited, async () => {
        await Promise.all([openTest(a), openTest(b)]);
        await Promise.all([editEvent(a, marker + ' disputa A1'), editEvent(b, marker + ' disputa A2')]);
        const offset = log.commands.length;
        const outcomes = await Promise.allSettled([save(a), save(b)]);
        // Preserve evidence for both responses, even when the UI or one request fails.
        const evidence = log.concorrencia = { tentativas: log.commands.slice(offset), recibos: [] };
        for (const attempt of evidence.tentativas) {
            if (!attempt.operationId) continue;
            try {
                const receipt = await api(users[attempt.conta], '/api/companies/' + ids.A + '/receipts/' + attempt.operationId);
                evidence.recibos.push({ conta: attempt.conta, operationId: attempt.operationId, http: receipt.status,
                    confirmado: receipt.status === 200 && receipt.body.recibo?.operacaoId === attempt.operationId });
            } catch (error) { evidence.recibos.push({ conta: attempt.conta, codigo: cleanError(error) }); }
        }
        const shared = await readOwn(a), saved = findTest(shared);
        evidence.revisaoFinal = shared.revision;
        evidence.mesmoRegistro = saved.id === originalId;
        evidence.vencedoraNoEstado = ['A1', 'A2'].find(label => saved.evento?.nome === marker + ' disputa ' + label) || null;
        const outcome = outcomes.map(result => result.status === 'fulfilled' ? result.value : null);
        const winner = outcome.findIndex(r => r?.http === 200 && r.code === 'COMMIT_CONFIRMADO'), loser = 1 - winner;
        requireCheck(winner >= 0 && outcome[loser]?.http === 409 && outcome[loser].code === 'CONFLITO_REVISAO', 'RESULTADO_CONCORRENCIA_DIVERGENTE');
        requireCheck(shared.revision === startRevision + 3 && evidence.mesmoRegistro && evidence.vencedoraNoEstado === 'A' + (winner + 1), 'CONCORRENCIA_NAO_PRESERVOU_GANHADOR');
        requireCheck(evidence.recibos.some(r => r.conta === outcome[winner].conta && r.confirmado)
            && evidence.recibos.some(r => r.conta === outcome[loser].conta && r.http === 404), 'RECIBOS_DA_CONCORRENCIA_DIVERGENTES');
        requireCheck((await pageStatus([a, b][loser].page)).startsWith('Conflito de revisao'), 'INTERFACE_NAO_MOSTROU_CONFLITO');
        return { resultados: outcome, revisaoFinal: shared.revision, vencedora: 'A' + (winner + 1) };
    });
    await check('Empresa B: interface sem acesso a A e leitura propria isolada', c?.binding, async () => {
        await c.page.waitForFunction(() => /POLITICA_EMPRESA_NAO_SUPORTADA/.test(document.getElementById('centralEstado')?.textContent || ''));
        const bState = await readOwn(c);
        const ui = await c.page.evaluate(() => ({ inert: document.getElementById('appArea').inert,
            calculator: typeof window.calcularFechamentoGerencialProposta !== 'undefined',
            avisoVisivel: Boolean(document.querySelector('#loginArea [role="alert"]')?.getClientRects().length) }));
        requireCheck(bState.records.length === 0 && ui.inert && !ui.calculator, 'ISOLAMENTO_VISUAL_B_DIVERGENTE');
        return { leituraPropria: 200, revisaoB: bState.revision, semCalculadoraMTZ: true, avisoVisivel: ui.avisoVisivel };
    });
    await check('API nega leitura cruzada autenticada nas duas direcoes', a?.binding && c?.binding, async () => {
        const [aToB, bToA] = await Promise.all([api(a, statePath('B')), api(c, statePath('A'))]);
        requireCheck([aToB, bToA].every(r => r.status === 403 && r.code === 'PERMISSAO_NEGADA' && !r.body.snapshotTexto), 'LEITURA_CRUZADA_NAO_NEGADA');
        return { leituraAparaB: 403, leituraBparaA: 403 };
    });
    await check('Empresa B exibe o aviso de politica incompativel', c?.binding, async () => {
        const alert = c.page.locator('#loginArea [role="alert"]');
        await c.page.waitForFunction(() => /POLITICA_EMPRESA_NAO_SUPORTADA/.test(document.getElementById('centralEstado')?.textContent || ''));
        requireCheck(await alert.isVisible(), 'AVISO_POLITICA_B_INVISIVEL');
        return { avisoVisivel: true };
    });
    await writeCheck('API nega escrita cruzada de A para B', a?.binding && c?.binding, async () => {
        const bOwn = await readOwn(c);
        const cross = await api(a, commandsPath('B'), { tipo: 'proposta.criar.v1', operacaoId: attempt('cross'),
            revisaoEsperada: bOwn.revision, dadosTexto: deniedTestData('cross') });
        requireCheck(cross.status === 403 && cross.code === 'PERMISSAO_NEGADA' && !cross.body.recibo, 'ESCRITA_CRUZADA_NAO_NEGADA');
        return { escritaAparaB: 403 };
    });
    await writeCheck('API bloqueia gravacao em B sem politica compativel', c?.binding, async () => {
        const before = await readOwn(c);
        const response = await api(c, commandsPath('B'), { tipo: 'proposta.criar.v1', operacaoId: attempt('policy'),
            revisaoEsperada: before.revision, dadosTexto: deniedTestData('policy') });
        requireCheck(response.status === 409 && response.code === 'POLITICA_EMPRESA_NAO_SUPORTADA' && !response.body.recibo, 'ESCRITA_B_NAO_BLOQUEADA');
        requireCheck((await readOwn(c)).revision === before.revision, 'REVISAO_B_FOI_ALTERADA');
        return { http: response.status, code: response.code, revisaoPreservada: before.revision };
    });
    await check('Visual: navegacao, leitura dos demais modulos e formulario responsivo', a?.ready, async () => {
        const page = a.page;
        const tabs = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-menu-item][data-tab], .tab-btn[data-tab]')].map(e => e.dataset.tab))]);
        requireCheck(tabs.length === 17, 'NUMERO_ABAS_DIVERGENTE');
        let visible = 0;
        for (const id of tabs) {
            await page.evaluate(id => abrirTab(id, { semRolagem: true }), id);
            if (await page.locator('#tab-' + id).isVisible()) visible++;
        }
        requireCheck(visible === tabs.length, 'ABA_NAO_RENDERIZADA');
        requireCheck(await page.locator('#tab-locadores input').first().isDisabled(), 'CONTROLE_LEGADO_HABILITADO');
        await page.evaluate(() => abrirTab('propostas', { semRolagem: true }));
        if (created) await openTest(a);
        await page.locator('#propostaFormTabItens').click();
        const layouts = [];
        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await page.evaluate(() => fecharSidebarMobile()); await delay(350);
            const section = page.locator('#propostaSecaoItens'), wrap = page.locator('.proposta-items-table-wrap');
            const box = await section.boundingBox();
            const delta = await wrap.evaluate(el => Math.max(0, el.scrollWidth - el.clientWidth));
            const docOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
            requireCheck(box && box.width > 0 && box.x >= -2 && box.x + box.width <= width + 2 && docOverflow <= 2, `LAYOUT_${width}_FORA_DO_VIEWPORT`);
            const output = `itens-${width}-${nonce}.png`;
            if (created && options.screenshots) {
                await section.screenshot({ path: path.join(path.dirname(reportFile), output), animations: 'disabled' });
                log.snapshots.push(output);
            }
            layouts.push({ width, altura: width === 390 ? 844 : 900, scrollInternoPx: delta, extravasamentoPx: docOverflow });
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        return { abasVisiveis: visible, demaisModulosSemEscrita: true, layouts };
    });
    for (const [label, user] of Object.entries(users)) {
        if (user.hasSession && !user.logged) await api(user, '/api/auth/logout', {}).catch(() => {});
        await check('Logout e invalidacao ' + label, user.logged, async () => {
            const page = user.page, button = page.locator('#tab-propostas').getByRole('button', { name: 'Sair', exact: true });
            requireCheck((await api(user, '/api/me')).status === 200, 'SESSAO_NAO_ESTAVA_ATIVA_ANTES_DO_LOGOUT');
            let usedUi = false, logout;
            if (await button.isVisible() && !await page.locator('#appArea').evaluate(el => el.inert)) {
                const [response] = await Promise.all([page.waitForResponse(r => r.url() === base + '/api/auth/logout'), button.click()]);
                logout = response.status(); usedUi = true;
            } else logout = (await api(user, '/api/auth/logout', {})).status;
            requireCheck(logout === 200, 'LOGOUT_HTTP_' + logout);
            const me = await api(user, '/api/me'), refresh = await api(user, '/api/auth/refresh', {});
            const cookiePresent = (await user.context.cookies(base)).some(c => accessNames.includes(c.name));
            requireCheck(me.status === 401 && refresh.status === 401 && !cookiePresent, 'SESSAO_AINDA_ATIVA_APOS_LOGOUT');
            await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
            await page.locator('#centralLogin').waitFor({ state: 'visible' });
            return { canal: usedUi ? 'interface' : 'api', logout, me: me.status, refresh: refresh.status, cookiesDeSessaoRemovidos: true };
        });
    }
    log.unexpectedNetwork = Object.fromEntries(Object.entries(log.network).filter(([key]) => /:(?:5\d\d|falha_transporte)$/.test(key)
        || /^(script|css|cdn|pagina):4\d\d$/.test(key)));
    await check('Navegador e rede sem falhas inesperadas', Object.values(users).some(user => user.logged), async () => {
        requireCheck(!log.browser.erro_js_nao_tratado && !log.browser.outro_erro && !Object.keys(log.unexpectedNetwork).length,
            'FALHAS_DE_NAVEGADOR_OU_REDE');
        return { falhasInesperadas: 0 };
    });
} catch (error) {
    log.results.push({ name: 'Execucao do roteiro', status: 'BLOQUEADO', code: cleanError(error) });
} finally {
    if (browser) await browser.close().catch(() => {});
    await mkdir(path.dirname(reportFile), { recursive: true });
    await writeFile(reportFile, JSON.stringify(log, null, 2), { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ checks: log.results.length, marker, resultado: 'RELATORIO_SANITIZADO_GERADO' }));
    if (log.results.some(check => check.status === 'REPROVADO' || check.status === 'BLOQUEADO')) process.exitCode = 1;
}
