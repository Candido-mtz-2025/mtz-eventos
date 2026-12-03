import { createHash } from 'node:crypto';
import pg from 'pg';
import { decodificarTextoEstrito } from '../../assets/js/core/legacy-state-codec.mjs';
import { prepararComandoPropostaTexto, validarComandoPropostaTexto, validarPropostasTexto } from '../../assets/js/core/proposal-command-kernels.mjs';
export const canonical = v => decodificarTextoEstrito(JSON.stringify(v)).texto;
export const hash = text => createHash('sha256').update(text).digest('hex');
export function fail(status, code) { throw Object.assign(Error(code), { status, code }); }
const permission = Object.freeze({ 'proposta.criar.v1': 'criar_proposta', 'proposta.editar.v1': 'editar_proposta' });
const connectionCodes = new Set(['ECONNREFUSED', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND', 'EAI_AGAIN']);
function connectionCode(error) {
    if (connectionCodes.has(error?.code)) return error.code;
    if (['timeout exceeded when trying to connect', 'timeout expired', 'Connection terminated due to connection timeout'].includes(error?.message)) return 'ETIMEDOUT';
    return null;
}
export function validateRequest(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).sort().join('|') !== 'dadosTexto|operacaoId|revisaoEsperada|tipo'
        || !Object.hasOwn(permission, body.tipo) || !Number.isSafeInteger(body.revisaoEsperada) || body.revisaoEsperada < 0
        || typeof body.operacaoId !== 'string' || !/^[a-z0-9][a-z0-9._:-]{0,159}$/.test(body.operacaoId)
        || typeof body.dadosTexto !== 'string' || !validarComandoPropostaTexto(body.tipo, body.dadosTexto)) fail(400, 'COMANDO_INVALIDO');
    return { ...body, dadosTexto: decodificarTextoEstrito(body.dadosTexto).texto };
}
function reduce(before, request, user, timestamp) {
    const result = prepararComandoPropostaTexto(request.tipo, before, request.dadosTexto,
        canonical({ operacaoId: request.operacaoId, atorReferencia: 'usuario:' + user, timestamp }));
    if (!result.ok) fail(422, result.codigo || 'REDUTOR_RECUSOU');
    if (!validarPropostasTexto(result.snapshotTexto)) fail(409, 'CANDIDATO_INVALIDO');
    return result.snapshotTexto;
}

function priorResult(operations, operationId, actor, fingerprint) {
    const previous = operations.get(operationId);
    if (!previous) return null;
    if (previous.receipt_actor !== actor || previous.fingerprint !== fingerprint) fail(409, 'IDEMPOTENCIA_CONFLITANTE');
    return { ...previous.result, codigo: 'OPERACAO_JA_CONCLUIDA' };
}

function validateBase(row, expectedRevision) {
    // Nao presumir que outra empresa adotou a politica MTZ ainda fixa no nucleo.
    if (row.policy !== 'mtz-gerencial-v2-20:1') fail(409, 'POLITICA_EMPRESA_NAO_SUPORTADA');
    if (row.revision !== expectedRevision) fail(409, 'CONFLITO_REVISAO');
}

export function createService(pool, { hooks = {} } = {}) {
    async function tx(identity, tenant, required, work, operationId, diagnostic) {
        if (tenant !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(tenant)) fail(400, 'EMPRESA_INVALIDA');
        let db, stageStart;
        const finishStage = () => {
            if (diagnostic?.etapa) diagnostic.duracoesMs[diagnostic.etapa] = Math.round(performance.now() - stageStart);
        };
        const stage = etapa => {
            if (!diagnostic) return;
            finishStage();
            diagnostic.etapa = etapa;
            stageStart = performance.now();
        };
        if (diagnostic) Object.assign(diagnostic, { duracoesMs: {}, commit: 'nao_solicitado', rollback: 'nao_executado' });
        try {
            stage('conexao_pool'); db = await pool.connect();
            stage('inicio_transacao');
            await db.query("BEGIN ISOLATION LEVEL READ COMMITTED; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='15s'");
            stage('identidade');
            const { rows: [resolved] } = await db.query(
                "WITH resolved AS MATERIALIZED (SELECT orc.resolve_actor($1,$2) AS id) SELECT id,set_config('orc.actor',id::text,true),set_config('orc.tenant',COALESCE($3::text,''),true) FROM resolved WHERE id IS NOT NULL",
                [identity.issuer, identity.subject, tenant]);
            const actor = resolved?.id;
            if (!actor) fail(401, 'NAO_AUTENTICADO');
            if (tenant !== null) {
                stage('autorizacao_empresa');
                const permissions = (await db.query('SELECT orc.lock_member($1,$2) AS permissions', [tenant, actor])).rows[0].permissions;
                if (!permissions || !permissions.includes('ler_propostas') || !permissions.includes(required)) fail(403, 'PERMISSAO_NEGADA');
            }
            await hooks.afterAuthorization?.({ operationId, actor, tenant });
            const result = await work(db, actor, stage);
            stage('pre_commit');
            await hooks.beforeCommit?.({ operationId, actor, tenant });
            stage('commit');
            if (diagnostic) diagnostic.commit = 'sem_confirmacao';
            const committed = await db.query('COMMIT');
            finishStage();
            if (diagnostic && committed.command === 'COMMIT') diagnostic.commit = 'confirmado';
            return result;
        } catch (e) {
            finishStage();
            if (diagnostic) {
                diagnostic.sqlState = e instanceof pg.DatabaseError && /^[0-9A-Z]{5}$/.test(e.code) ? e.code : null;
                diagnostic.codigoConexao = connectionCode(e);
            }
            if (db) {
                const rollback = await db.query('ROLLBACK').then(() => 'confirmado', () => 'falhou');
                if (diagnostic) diagnostic.rollback = rollback;
            }
            throw e;
        } finally { db?.release(); }
    }
    async function authoritative(db, tenant, stage = () => {}) {
        stage('leitura_estado_e_historico');
        // Um snapshot MVCC para estado e historico, sem bloquear a linha de estado.
        const result = await db.query(
            "SELECT s.revision,s.snapshot_text,c.genesis_text,c.policy,h.events " +
            "FROM orc.state s JOIN orc.companies c ON c.id=s.tenant_id " +
            "CROSS JOIN LATERAL (SELECT COALESCE(jsonb_agg(to_jsonb(e) ORDER BY e.revision),'[]'::jsonb) AS events FROM (" +
            "SELECT j.*,r.fingerprint,r.actor_id AS receipt_actor,r.revision AS receipt_revision,r.result,a.evidence,a.actor_id AS audit_actor,a.revision AS audit_revision " +
            "FROM orc.journal j LEFT JOIN orc.receipts r USING(tenant_id,operation_id) LEFT JOIN orc.audit a USING(tenant_id,operation_id) WHERE j.tenant_id=s.tenant_id" +
            ") e) h WHERE s.tenant_id=$1", [tenant]);
        if (result.rowCount !== 1) fail(403, 'PERMISSAO_NEGADA');
        const { events, ...row } = result.rows[0];
        stage('validacao_historico');
        let current = row.genesis_text;
        if (!validarPropostasTexto(current)) fail(409, 'GENESIS_INVALIDO');
        const operations = new Map();
        let revision = 0;
        for (const event of events) {
            const command = { tipo: event.command, operacaoId: event.operation_id, revisaoEsperada: revision, dadosTexto: event.data_text };
            if (event.revision !== ++revision || event.policy !== row.policy || event.before_hash !== hash(current)
                || event.receipt_actor !== event.actor_id || event.audit_actor !== event.actor_id
                || event.receipt_revision !== revision || event.audit_revision !== revision
                || event.fingerprint !== hash(canonical(command))) fail(409, 'PREFIXO_INVALIDO');
            current = reduce(current, command, event.actor_id, event.timestamp_text);
            const receipt = { operacaoId: event.operation_id, revisao: revision, ator: event.actor_id, politica: event.policy, hash: hash(current) };
            if (current !== event.snapshot_text || hash(current) !== event.after_hash
                || canonical(event.result?.recibo) !== canonical(receipt) || event.result?.snapshotTexto !== current
                || canonical(event.evidence) !== canonical(receipt)) fail(409, 'PREFIXO_INVALIDO');
            operations.set(event.operation_id, event);
        }
        if (revision !== row.revision || current !== row.snapshot_text) fail(409, 'RAIZ_DIVERGENTE');
        return { row, operations };
    }
    const readResult = row => ({ ok: true, revisao: row.revision, snapshotTexto: row.snapshot_text, politica: row.policy });
    return Object.freeze({
        me: identity => tx(identity, null, null, async (db, actor) => ({ usuario: actor,
            empresas: (await db.query("SELECT c.id,c.name,c.policy,m.permissions FROM orc.companies c JOIN orc.members m ON m.tenant_id=c.id WHERE m.user_id=$1 AND m.active AND 'ler_propostas'=ANY(m.permissions)", [actor])).rows })),
        read: (identity, tenant) => tx(identity, tenant, 'ler_propostas', async db => readResult((await authoritative(db, tenant)).row)),
        execute(identity, tenant, body, diagnostic) {
            const request = validateRequest(body), fingerprint = hash(canonical(request));
            return tx(identity, tenant, permission[request.tipo], async (db, actor, stage) => {
                const { row, operations } = await authoritative(db, tenant, stage);
                const previous = priorResult(operations, request.operacaoId, actor, fingerprint);
                if (previous) return previous;
                stage('validacao_revisao');
                validateBase(row, request.revisaoEsperada);
                stage('preparacao_comando');
                const timestamp = new Date().toISOString(), next = reduce(row.snapshot_text, request, actor, timestamp), revision = row.revision + 1;
                const receipt = { operacaoId: request.operacaoId, revisao: revision, ator: actor, politica: row.policy, hash: hash(next) };
                const result = { ok: true, codigo: 'COMMIT_CONFIRMADO', recibo: receipt, snapshotTexto: next };
                // RETURNING liga as gravacoes; perder a base validada nao gera nenhum registro.
                stage('gravacao_atomica');
                const written = await db.query(
                    "WITH updated AS (UPDATE orc.state s SET revision=s.revision+1,snapshot_text=$5::text " +
                    "WHERE s.tenant_id=$1 AND s.revision=$2 AND encode(sha256(convert_to(s.snapshot_text,'UTF8')),'hex')=$3::text " +
                    "AND EXISTS (SELECT 1 FROM orc.companies c WHERE c.id=s.tenant_id AND c.policy=$4::text " +
                    "AND encode(sha256(convert_to(c.genesis_text,'UTF8')),'hex')=$13::text) RETURNING s.tenant_id,s.revision), " +
                    "journal AS (INSERT INTO orc.journal(tenant_id,revision,operation_id,actor_id,command,data_text,timestamp_text,policy,before_hash,after_hash,snapshot_text) " +
                    "SELECT tenant_id,revision,$6::text,$7::uuid,$8::text,$9::text,$10::text,$4::text,$3::text,$11::jsonb->>'hash',$5::text FROM updated RETURNING tenant_id,revision), " +
                    "audited AS (INSERT INTO orc.audit(tenant_id,operation_id,actor_id,revision,evidence) " +
                    "SELECT tenant_id,$6::text,$7::uuid,revision,$11::jsonb FROM journal RETURNING tenant_id,revision) " +
                    "INSERT INTO orc.receipts(tenant_id,operation_id,actor_id,fingerprint,revision,result) " +
                    "SELECT tenant_id,$6::text,$7::uuid,$12::text,revision,jsonb_build_object('ok',true,'codigo','COMMIT_CONFIRMADO','recibo',$11::jsonb,'snapshotTexto',$5::text) FROM audited",
                    [tenant, row.revision, hash(row.snapshot_text), row.policy, next, request.operacaoId, actor, request.tipo,
                        request.dadosTexto, timestamp, receipt, fingerprint, hash(row.genesis_text)]);
                if (written.rowCount !== 1) {
                    const latest = await authoritative(db, tenant, stage);
                    const replay = priorResult(latest.operations, request.operacaoId, actor, fingerprint);
                    if (replay) return replay;
                    validateBase(latest.row, request.revisaoEsperada);
                    fail(409, 'RAIZ_DIVERGENTE');
                }
                // Checkpoints de falha usados apenas pelo laboratorio, antes do COMMIT.
                await hooks.afterState?.({ operationId: request.operacaoId });
                await hooks.afterJournal?.({ operationId: request.operacaoId });
                await hooks.afterAudit?.({ operationId: request.operacaoId });
                return result;
            }, request.operacaoId, diagnostic);
        },
        recover: (identity, tenant, operationId) => tx(identity, tenant, 'ler_propostas', async (db, actor) => {
            const { operations } = await authoritative(db, tenant);
            const found = operations.get(operationId);
            if (found?.receipt_actor !== actor) fail(404, 'OPERACAO_NAO_ENCONTRADA');
            return found.result;
        })
    });
}
