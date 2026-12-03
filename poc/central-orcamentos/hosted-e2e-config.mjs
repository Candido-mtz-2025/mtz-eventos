const labels = ['A1', 'A2', 'B1'];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const requestId = value => typeof value === 'string' && uuid.test(value) ? value : null;
export const operationId = value => typeof value === 'string' && value.startsWith('central:') && uuid.test(value.slice(8)) ? value : null;

export function readHostedOptions(args, env) {
    if (args.length !== 1 || !['--read-only', '--write-synthetic'].includes(args[0])) throw Error('MODO_EXPLICITO_NECESSARIO');
    let url;
    try { url = new URL(env.MTZ_HML_ORIGIN); } catch { throw Error('ORIGEM_HOMOLOGACAO_INVALIDA'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash
        || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com$/.test(url.hostname)) throw Error('ORIGEM_HOMOLOGACAO_INVALIDA');
    return { origin: url.origin, write: args[0] === '--write-synthetic', screenshots: env.MTZ_HML_SCREENSHOTS === 'yes' };
}

export function parseHostedCredentials(raw) {
    let items;
    try {
        if (typeof raw !== 'string' || raw.length > 16000) throw Error();
        items = JSON.parse(raw);
    } catch { throw Error('CREDENCIAIS_JSON_INVALIDAS'); }
    if (!items || Array.isArray(items) || typeof items !== 'object' || !Object.keys(items).length
        || Object.keys(items).some(label => !labels.includes(label))) throw Error('CREDENCIAIS_JSON_INVALIDAS');
    for (const item of Object.values(items)) {
        if (!item || Object.keys(item).sort().join('|') !== 'email|password' || typeof item.email !== 'string'
            || item.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)
            || typeof item.password !== 'string' || !item.password.length || item.password.length > 1024) throw Error('CREDENCIAIS_JSON_INVALIDAS');
    }
    if (new Set(Object.values(items).map(item => item.email.toLowerCase())).size !== Object.keys(items).length) throw Error('CONTAS_REPETIDAS');
    return items;
}
