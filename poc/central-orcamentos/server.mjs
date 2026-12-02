import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadOnlineConfig, createHostedPool, StartupFailure } from './online-config.mjs';
import { createSupabaseVerifier, createSupabaseSessions } from './auth.mjs';
import { createService } from './service.mjs';
import { createHttpServer } from './http.mjs';
export async function startOnline(env) {
    const config = loadOnlineConfig(env), pool = await createHostedPool(config);
    try {
        let verify, sessions;
        try {
            verify = createSupabaseVerifier(config);
            sessions = createSupabaseSessions({ url: config.supabaseUrl, publishableKey: config.publishableKey, verify, origin: config.origin });
        } catch { throw new StartupFailure('autenticacao_supabase', 'ADAPTADOR_SUPABASE_NAO_INICIADO'); }
        let tls, server;
        try { tls = config.tlsCertFile ? { cert: await readFile(config.tlsCertFile), key: await readFile(config.tlsKeyFile) } : null; }
        catch { throw new StartupFailure('servidor_http', 'ARQUIVOS_TLS_HTTP_ILEGIVEIS'); }
        try {
            server = createHttpServer({ service: createService(pool), verify, sessions, config, tls,
                logger: entry => process.stdout.write(JSON.stringify(entry) + '\n') });
        } catch { throw new StartupFailure('servidor_http', 'SERVIDOR_HTTP_NAO_CRIADO'); }
        try { await new Promise((resolve, reject) => { server.once('error', reject); server.listen(config.port, '0.0.0.0', resolve); }); }
        catch (error) {
            const code = ['EADDRINUSE', 'EACCES', 'EADDRNOTAVAIL'].includes(error?.code) ? error.code : 'PORTA_NAO_ABERTA';
            throw new StartupFailure('servidor_http', code);
        }
        return { server, stop: async () => { await new Promise(r => server.close(r)); await pool.end(); } };
    } catch (e) { await pool.end().catch(() => {}); throw e; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const app = await startOnline(process.env); console.log('Homologacao online configurada. Somente dois comandos habilitados.');
        process.once('SIGINT', app.stop); process.once('SIGTERM', app.stop);
    } catch (error) {
        const { stage, code } = error instanceof StartupFailure ? error : { stage: 'inicializacao', code: 'FALHA_NAO_CLASSIFICADA' };
        console.error(JSON.stringify({ evento: 'INICIALIZACAO_RECUSADA', etapa: stage, codigo: code }));
        process.exitCode = 1;
    }
}
