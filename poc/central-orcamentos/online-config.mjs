import { BlockList, isIP } from 'node:net';
import pg from 'pg';
import { readFile } from 'node:fs/promises';

export class StartupFailure extends Error {
    constructor(stage, code) {
        super(code);
        this.stage = stage;
        this.code = code;
    }
}
const invalid = code => { throw new StartupFailure('configuracao', code); };
const invalidRender = code => { throw new StartupFailure('metadados_render', code); };
const originUrl = (value, code) => {
    let url; try { url = new URL(value); } catch { invalid(code); }
    if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password
        || isIP(url.hostname) || url.hostname === 'localhost' || url.hostname.endsWith('.github.io')) invalid(code);
    return url;
};
export function postgresConfig(connectionString, ca) {
    let url; try { url = new URL(connectionString); } catch { invalid('DATABASE_URL_INVALIDA'); }
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username || !url.password || !url.pathname.slice(1)) invalid('DATABASE_URL_INVALIDA');
    if ([...url.searchParams.keys()].some(k => /ssl|options/i.test(k))) invalid('DATABASE_URL_PARAMETRO_PROIBIDO');
    return { connectionString, ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
        max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000, statement_timeout: 15000 };
}
export function loadOnlineConfig(env) {
    if (env.APP_ENV !== 'homologation') invalid('APP_ENV_INVALIDO');
    const target = env.DEPLOYMENT_TARGET || 'direct', renderEdge = target === 'render';
    if (!['direct', 'render'].includes(target)) invalid('DEPLOYMENT_TARGET_INVALIDO');
    let renderOrigin;
    if (renderEdge) {
        if (env.RENDER !== 'true') invalidRender('RENDER_INVALIDO');
        if (env.RENDER_SERVICE_TYPE !== 'web') invalidRender('RENDER_SERVICE_TYPE_INVALIDO');
        if (!env.PORT) invalidRender('PORT_AUSENTE');
        if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com$/.test(env.RENDER_EXTERNAL_HOSTNAME || '')) invalidRender('RENDER_EXTERNAL_HOSTNAME_INVALIDO');
        let external;
        try { external = new URL(env.RENDER_EXTERNAL_URL); } catch { invalidRender('RENDER_EXTERNAL_URL_INVALIDA'); }
        if (external.protocol !== 'https:' || external.port || external.username || external.password
            || external.pathname !== '/' || external.search || external.hash) invalidRender('RENDER_EXTERNAL_URL_INVALIDA');
        if (external.hostname !== env.RENDER_EXTERNAL_HOSTNAME) invalidRender('RENDER_ORIGEM_DIVERGENTE');
        if (env.TLS_CERT_FILE || env.TLS_KEY_FILE || env.TRUSTED_PROXY_CIDRS?.trim()) invalid('RENDER_PROXY_TLS_INCOMPATIVEL');
        renderOrigin = external.origin;
    }
    const origin = originUrl(env.PUBLIC_ORIGIN || renderOrigin, 'PUBLIC_ORIGIN_INVALIDA');
    const supabase = originUrl(env.SUPABASE_URL, 'SUPABASE_URL_INVALIDA');
    if (renderEdge && origin.origin !== renderOrigin) invalid('PUBLIC_ORIGIN_DIVERGENTE');
    const algorithms = (env.SUPABASE_JWT_ALGORITHMS || '').split(',').map(x => x.trim());
    if (!algorithms.length || algorithms.some(a => !['RS256', 'ES256'].includes(a))) invalid('SUPABASE_JWT_ALGORITHMS_INVALIDO');
    if (!env.SUPABASE_AUDIENCE) invalid('SUPABASE_AUDIENCE_AUSENTE');
    if (!env.SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) invalid('SUPABASE_PUBLISHABLE_KEY_INVALIDA');
    const database = postgresConfig(env.DATABASE_URL);
    let username; try { username = decodeURIComponent(new URL(env.DATABASE_URL).username); } catch { invalid('DATABASE_URL_INVALIDA'); }
    if (!/^orc_app(?:\.[a-z0-9-]+)?$/.test(username)) invalid('DATABASE_URL_ROLE_INVALIDA');
    const port = Number(env.PORT || 3000);
    if (!Number.isSafeInteger(port) || port < 1 || port > 65535) invalid('PORT_INVALIDA');
    const cidrs = (env.TRUSTED_PROXY_CIDRS || '').split(',').map(x => x.trim()).filter(Boolean);
    if (Boolean(env.TLS_CERT_FILE) !== Boolean(env.TLS_KEY_FILE) || (!renderEdge && !env.TLS_CERT_FILE && !cidrs.length)) invalid('TLS_HTTP_OU_PROXY_INVALIDO');
    const proxies = new BlockList();
    for (const cidr of cidrs) {
        const [address, prefix] = cidr.split('/'), family = isIP(address);
        if (!family || !/^\d+$/.test(prefix) || Number(prefix) < 1 || Number(prefix) > (family === 4 ? 32 : 128)) invalid('TRUSTED_PROXY_CIDRS_INVALIDO');
        proxies.addSubnet(address, Number(prefix), family === 4 ? 'ipv4' : 'ipv6');
    }
    const issuer = supabase.origin + '/auth/v1';
    return Object.freeze({ mode: 'online', renderEdge, origin: origin.origin, supabaseUrl: supabase.origin, issuer,
        jwksUrl: issuer + '/.well-known/jwks.json', audience: env.SUPABASE_AUDIENCE, algorithms,
        publishableKey: env.SUPABASE_PUBLISHABLE_KEY, database, port,
        caFile: env.PG_CA_FILE || null, tlsCertFile: env.TLS_CERT_FILE || null, tlsKeyFile: env.TLS_KEY_FILE || null,
        trustedProxy: address => { const ip = (address || '').replace(/^::ffff:/, ''); const family = isIP(ip); return !!family && proxies.check(ip, family === 4 ? 'ipv4' : 'ipv6'); } });
}
const tlsCodes = new Set(['SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_GET_ISSUER_CERT',
    'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'ERR_TLS_CERT_ALTNAME_INVALID']);
const networkCodes = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', 'ETIMEDOUT', '53300', '57P03']);
function connectFailure(error) {
    const code = error?.code, message = typeof error?.message === 'string' ? error.message : '';
    if (tlsCodes.has(code)) return new StartupFailure('tls_postgres', code);
    if (typeof code === 'string' && /^(ERR_TLS_|ERR_SSL_|ERR_OSSL_)/.test(code)) return new StartupFailure('tls_postgres', 'TLS_NEGOCIACAO_FALHOU');
    if (message === 'The server does not support SSL connections' || message === 'There was an error establishing an SSL connection') {
        return new StartupFailure('tls_postgres', 'TLS_NEGOCIACAO_RECUSADA');
    }
    if (code === '28P01' || code === '28000') return new StartupFailure('autenticacao_postgres', code);
    if (/^tenant or user not found\b/i.test(message)) return new StartupFailure('autenticacao_postgres', 'POOLER_TENANT_OU_ROLE_NAO_ENCONTRADO');
    if (message === 'timeout expired' || message === 'timeout exceeded when trying to connect'
        || message === 'Connection terminated due to connection timeout') return new StartupFailure('conexao_postgres', 'ETIMEDOUT');
    return new StartupFailure('conexao_postgres', networkCodes.has(code) ? code : 'CONEXAO_NAO_CLASSIFICADA');
}

export async function createHostedPool(config) {
    let ca;
    if (config.caFile) {
        try { ca = await readFile(config.caFile, 'utf8'); }
        catch (error) { throw new StartupFailure('ca_postgres', error?.code === 'ENOENT' ? 'CA_ARQUIVO_AUSENTE' : 'CA_ARQUIVO_ILEGIVEL'); }
        if (!ca.trim()) throw new StartupFailure('ca_postgres', 'CA_ARQUIVO_VAZIO');
    }
    const pool = new pg.Pool({ ...config.database, ssl: { ...config.database.ssl, ...(ca ? { ca } : {}) } });
    pool.on('error', () => {});
    try {
        let client;
        try { client = await pool.connect(); } catch (error) { throw connectFailure(error); }
        try {
            let role;
            try { role = (await client.query('SELECT current_user AS name,rolsuper,rolbypassrls,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user')).rows[0]; }
            catch { throw new StartupFailure('privilegios_postgres', 'CONSULTA_ROLE_FALHOU'); }
            if (role?.name !== 'orc_app') throw new StartupFailure('privilegios_postgres', 'ROLE_OPERACIONAL_INCORRETA');
            if (role.rolsuper || role.rolbypassrls || role.rolcreatedb || role.rolcreaterole) throw new StartupFailure('privilegios_postgres', 'PRIVILEGIOS_OPERACIONAIS_INVALIDOS');

            let marker;
            try { marker = (await client.query("SELECT obj_description(to_regnamespace('orc'),'pg_namespace') AS marker")).rows[0]?.marker; }
            catch { throw new StartupFailure('marcador_schema', 'CONSULTA_MARCADOR_FALHOU'); }
            if (marker !== 'mtz-homologation-synthetic-only-v1') throw new StartupFailure('marcador_schema', 'SCHEMA_HOMOLOGACAO_NAO_PREPARADO');
        } finally { client.release(); }
        return pool;
    } catch (error) { await pool.end().catch(() => {}); throw error; }
}
