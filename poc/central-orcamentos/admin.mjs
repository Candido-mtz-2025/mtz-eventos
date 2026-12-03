import pg from 'pg';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { text } from 'node:stream/consumers';
import { postgresConfig } from './online-config.mjs';
import { exportLogicalBackup, restoreLogicalBackup } from './backup.mjs';
import { canonical, genesis, ids } from './fixture.mjs';
export async function hardenExistingSchema(pool, { privateSchemaConfirmed } = {}) {
    if (privateSchemaConfirmed !== true) throw Error('CONFIRMAR_ORC_FORA_DA_DATA_API');
    const db = await pool.connect(); let temporaryOwner = false;
    try {
        await db.query('BEGIN');
        const marker = (await db.query("SELECT obj_description('orc'::regnamespace,'pg_namespace') AS marker")).rows[0].marker;
        if (marker !== 'mtz-homologation-synthetic-only-v1') throw Error('SCHEMA_HOMOLOGACAO_NAO_CONFIRMADO');
        const table = (await db.query("SELECT pg_get_userbyid(c.relowner) AS owner,c.relforcerowsecurity AS forced FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='orc' AND c.relname='users' AND c.relkind='r'")).rows[0];
        const functions = (await db.query("SELECT p.proname,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='orc' AND p.proname IN ('tenant','actor','resolve_actor') AND (p.pronargs=0 OR p.proname='resolve_actor' AND p.pronargs=2)")).rows;
        if (table?.owner !== 'orc_owner' || table.forced || functions.length !== 3 || functions.some(f => f.owner !== 'orc_owner')) throw Error('ESTRUTURA_FORA_DO_ESCOPO');
        const version = Number((await db.query('SHOW server_version_num')).rows[0].server_version_num);
        const canSet = (await db.query("SELECT pg_has_role(current_user,'orc_owner',$1) AS allowed", [version >= 160000 ? 'SET' : 'MEMBER'])).rows[0].allowed;
        if (!canSet) {
            const existing = (await db.query("SELECT 1 FROM pg_auth_members WHERE roleid='orc_owner'::regrole AND member=(SELECT oid FROM pg_roles WHERE rolname=current_user) AND grantor=(SELECT oid FROM pg_roles WHERE rolname=current_user)")).rowCount;
            if (existing) throw Error('GRANT_ADMIN_PREEXISTENTE_REQUER_REVISAO');
            await db.query(version >= 160000 ? 'GRANT orc_owner TO CURRENT_USER WITH SET TRUE' : 'GRANT orc_owner TO CURRENT_USER');
            temporaryOwner = true;
            if (version >= 160000) await db.query('GRANT orc_owner TO CURRENT_USER WITH INHERIT FALSE');
        }
        await db.query('SET LOCAL ROLE orc_owner');
        // Sem FORCE: resolve_actor consulta o diretorio privado antes de definir orc.actor.
        await db.query('ALTER TABLE orc.users ENABLE ROW LEVEL SECURITY');
        await db.query('ALTER FUNCTION orc.tenant() SET search_path=pg_catalog,pg_temp');
        await db.query('ALTER FUNCTION orc.actor() SET search_path=pg_catalog,pg_temp');
        await db.query('RESET ROLE');
        if (temporaryOwner) await db.query('REVOKE orc_owner FROM CURRENT_USER');
        await db.query('COMMIT');
    } catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; }
    finally { db.release(); }
}
export async function applySchema(pool, { password, privateSchemaConfirmed } = {}) {
    if (privateSchemaConfirmed !== true) throw Error('CONFIRMAR_ORC_FORA_DA_DATA_API');
    if (typeof password !== 'string' || password.length < 24) throw Error('SENHA_OPERACIONAL_FORTE_NECESSARIA');
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        if ((await db.query("SELECT to_regnamespace('orc') AS schema")).rows[0].schema) throw Error('SCHEMA_JA_EXISTE_NAO_SOBRESCREVER');
        if ((await db.query("SELECT 1 FROM pg_roles WHERE rolname IN ('orc_owner','orc_app')")).rowCount) throw Error('ROLES_JA_EXISTEM_NAO_REUTILIZAR');
        await db.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
        const sql = (await db.query("SELECT format('ALTER ROLE orc_app LOGIN PASSWORD %L',$1::text) AS sql", [password])).rows[0].sql;
        await db.query(sql); await db.query('COMMIT');
    } catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; }
    finally { db.release(); }
}
class DemoSeedFailure extends Error {}
const demoTableNames = ['companies', 'users', 'members', 'state', 'journal', 'receipts', 'audit'];
const demoTables = demoTableNames.map(name => 'orc.' + name);
const seedColumns = {
    companies: 'id,name,policy,genesis_text', state: 'tenant_id,revision,snapshot_text',
    users: 'id,issuer,subject', members: 'tenant_id,user_id,active,permissions',
};
const demoPermissions = ['ler_propostas', 'ler_aplicativo', 'criar_proposta', 'editar_proposta'];
const seedPolicy = company => company === 'A' ? 'mtz-gerencial-v2-20:1' : null;

async function ownerMemberships(db) {
    return (await db.query(`SELECT grantor::text,admin_option,inherit_option,set_option,grantor=session_user::regrole AS own_grant
        FROM pg_auth_members WHERE roleid='orc_owner'::regrole AND member=session_user::regrole ORDER BY grantor`)).rows;
}

async function seedAclSnapshot(db) {
    return (await db.query(`SELECT c.relname, c.relowner='orc_owner'::regrole AS owned, c.relrowsecurity, c.relforcerowsecurity,
        COALESCE(c.relacl::text,'{}') AS acl, has_any_column_privilege(session_user,c.oid,'INSERT') AS admin_insert,
        ARRAY(SELECT COALESCE(a.attacl::text,'{}') FROM pg_attribute a
            WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum) AS column_acl
        FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='orc' AND c.relkind='r' AND c.relname=ANY($1::text[]) ORDER BY c.relname`, [demoTableNames])).rows;
}

async function lockWithTemporaryOwner(db) {
    const { valid, version } = (await db.query(`SELECT current_user=session_user AND rolname NOT IN ('orc_app','orc_owner')
        AND (rolsuper OR rolbypassrls) AS valid, current_setting('server_version_num')::int AS version
        FROM pg_roles WHERE rolname=session_user`)).rows[0];
    if (version < 160000) throw new DemoSeedFailure('DEMO_ADMIN_TEMPORARIO_EXIGE_PG16');
    if (!valid) throw new DemoSeedFailure('DEMO_ADMIN_SEM_BYPASS_PREEXISTENTE');
    const memberships = await ownerMemberships(db);
    const { can_set: canSet } = (await db.query("SELECT pg_has_role(session_user,'orc_owner','SET') AS can_set")).rows[0];
    if (!canSet) {
        if (memberships.some(m => m.own_grant)) throw new DemoSeedFailure('DEMO_GRANT_PREEXISTENTE_REQUER_REVISAO');
        try { await db.query('GRANT orc_owner TO SESSION_USER WITH SET TRUE, INHERIT FALSE, ADMIN FALSE GRANTED BY CURRENT_USER'); }
        catch (error) {
            if (error?.code === '42501') throw new DemoSeedFailure('DEMO_ADMIN_SEM_AUTORIDADE_ORC_OWNER');
            throw error;
        }
        const grant = (await ownerMemberships(db)).find(m => m.own_grant);
        if (!grant?.set_option || grant.inherit_option || grant.admin_option) throw new DemoSeedFailure('DEMO_GRANT_TEMPORARIO_NAO_CONFIRMADO');
    }
    await db.query('SET LOCAL ROLE orc_owner');
    await db.query('LOCK TABLE ' + demoTables.join(',') + ' IN ACCESS EXCLUSIVE MODE');
    await db.query('SET LOCAL ROLE NONE');
    const acl = await seedAclSnapshot(db);
    if (acl.length !== demoTables.length || acl.some(t => !t.owned || !t.relrowsecurity || t.relforcerowsecurity !== (t.relname !== 'users'))) {
        throw new DemoSeedFailure('DEMO_RLS_OU_PROPRIETARIO_FORA_DO_ESPERADO');
    }
    if (acl.some(t => Object.hasOwn(seedColumns, t.relname) && t.admin_insert)) {
        throw new DemoSeedFailure('DEMO_INSERT_PREEXISTENTE_REQUER_REVISAO');
    }
    return { acl, memberships, revokeOwner: !canSet };
}

async function setSeedInsert(db, grant) {
    await db.query('SET LOCAL ROLE orc_owner');
    for (const [table, columns] of Object.entries(seedColumns)) {
        await db.query(`${grant ? 'GRANT' : 'REVOKE'} INSERT (${columns}) ON orc.${table} ${grant ? 'TO' : 'FROM'} SESSION_USER`);
    }
    await db.query('SET LOCAL ROLE NONE');
}

export async function seedHostedDemo(pool, issuer, members, { temporaryAdmin = false } = {}) {
    const url = new URL(issuer);
    if (url.protocol !== 'https:' || issuer !== url.origin + '/auth/v1') throw new DemoSeedFailure('ISSUER_AUTH_INVALIDO');
    if (!Array.isArray(members) || members.length !== 3 || members.some(m => !m || Object.keys(m).sort().join('|') !== 'company|email'
        || !['A', 'B'].includes(m.company) || typeof m.email !== 'string' || m.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email))
        || members.filter(m => m.company === 'A').length !== 2) throw new DemoSeedFailure('DEMO_EXIGE_DOIS_MEMBROS_A_E_UM_B');
    const emails = members.map(m => m.email.toLowerCase());
    if (new Set(emails).size !== 3) throw new DemoSeedFailure('DEMO_EMAIL_DUPLICADO');
    const db = await pool.connect(); let discard = false;
    try {
        await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
        await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL row_security=off");
        const marker = (await db.query("SELECT obj_description(to_regnamespace('orc'),'pg_namespace') AS marker")).rows[0].marker;
        if (marker !== 'mtz-homologation-synthetic-only-v1') throw new DemoSeedFailure('DESTINO_NAO_HOMOLOGACAO');
        const access = temporaryAdmin ? await lockWithTemporaryOwner(db) : null;
        if (!access) await db.query('LOCK TABLE ' + demoTables.join(',') + ' IN ACCESS EXCLUSIVE MODE');
        // row_security=off causes an error, rather than treating filtered rows as an empty database.
        if ((await db.query(demoTables.map(table => 'SELECT 1 FROM ' + table).join(' UNION ALL ') + ' LIMIT 1')).rowCount) {
            throw new DemoSeedFailure('DEMO_EXIGE_BASE_VAZIA');
        }
        const auth = (await db.query(`SELECT lower(email) AS email,id::text AS subject FROM auth.users
            WHERE lower(email)=ANY($1::text[]) AND deleted_at IS NULL AND is_anonymous IS NOT TRUE`, [emails])).rows;
        const subjects = new Map(auth.map(user => [user.email, user.subject]));
        if (auth.length !== 3 || emails.some(email => !subjects.has(email)) || new Set(subjects.values()).size !== 3) {
            throw new DemoSeedFailure('DEMO_IDENTIDADES_AUTH_NAO_CONFIRMADAS');
        }
        const expected = new Map();
        if (access) await setSeedInsert(db, true);
        for (const company of ['A', 'B']) {
            const initial = canonical(genesis(company));
            await db.query(`INSERT INTO orc.companies(${seedColumns.companies}) VALUES($1,$2,$3,$4)`, [ids[company], 'Empresa ficticia ' + company, seedPolicy(company), initial]);
            await db.query(`INSERT INTO orc.state(${seedColumns.state}) VALUES($1,0,$2)`, [ids[company], initial]);
        }
        for (const member of members) {
            const subject = subjects.get(member.email.toLowerCase()), tenant = ids[member.company], id = randomUUID();
            await db.query(`INSERT INTO orc.users(${seedColumns.users}) VALUES($1,$2,$3)`, [id, issuer, subject]);
            await db.query(`INSERT INTO orc.members(${seedColumns.members}) VALUES($1,$2,true,$3)`, [tenant, id, demoPermissions]);
            expected.set(subject, tenant);
        }
        if (access) {
            await setSeedInsert(db, false);
            if (access.revokeOwner) await db.query('REVOKE orc_owner FROM SESSION_USER GRANTED BY CURRENT_USER');
            if (JSON.stringify(await seedAclSnapshot(db)) !== JSON.stringify(access.acl)
                || JSON.stringify(await ownerMemberships(db)) !== JSON.stringify(access.memberships)) {
                throw new DemoSeedFailure('DEMO_PRIVILEGIOS_RESIDUAIS_DETECTADOS');
            }
        }
        const states = (await db.query(`SELECT c.id,c.name,c.policy,c.genesis_text,s.revision,s.snapshot_text
            FROM orc.companies c JOIN orc.state s ON s.tenant_id=c.id`)).rows;
        if (states.length !== 2 || ['A', 'B'].some(company => {
            const row = states.find(s => s.id === ids[company]), initial = canonical(genesis(company));
            return !row || row.revision !== 0 || row.name !== 'Empresa ficticia ' + company || row.policy !== seedPolicy(company)
                || row.genesis_text !== initial || row.snapshot_text !== initial;
        })) throw new DemoSeedFailure('DEMO_ESTADO_INICIAL_NAO_CONFIRMADO');
        const verified = (await db.query(`SELECT u.subject,u.active AS user_active,m.tenant_id,m.active,m.permissions
            FROM orc.members m JOIN orc.users u ON u.id=m.user_id WHERE u.issuer=$1`, [issuer])).rows;
        if (verified.length !== expected.size || new Set(verified.map(m => m.subject)).size !== expected.size
            || verified.some(m => expected.get(m.subject) !== m.tenant_id || !m.active || !m.user_active
                || m.permissions.join('|') !== demoPermissions.join('|'))) throw new DemoSeedFailure('DEMO_VINCULOS_NAO_CONFIRMADOS');
        const { counts } = (await db.query('SELECT ARRAY[' + demoTables.map(table => `(SELECT count(*)::int FROM ${table})`).join(',') + '] AS counts')).rows[0];
        if (counts.join(',') !== '2,3,3,2,0,0,0') throw new DemoSeedFailure('DEMO_CONTAGENS_NAO_CONFIRMADAS');
        await db.query('COMMIT');
        return { codigo: 'DEMO_CRIADA_E_VALIDADA', empresaA: 2, empresaB: 1, ...(access && { acessoTemporarioRevogado: true }) };
    } catch (e) {
        try { await db.query('ROLLBACK'); } catch { discard = true; }
        throw e;
    } finally { db.release(discard); }
}
async function run() {
    const [command, file, mode, ...extra] = process.argv.slice(2), env = process.env;
    if (env.APP_ENV !== 'homologation' || env.CONFIRM_SYNTHETIC_ADMIN !== 'yes') throw Error('AUTORIZACAO_ADMINISTRATIVA_EXPLICITA_NECESSARIA');
    const restoring = command === 'restore-isolated', url = new URL(restoring ? env.RESTORE_DATABASE_URL : env.ADMIN_DATABASE_URL);
    if (restoring && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw Error('RESTAURACAO_SOMENTE_EM_DESTINO_LOCAL_ISOLADO');
    if (!restoring && url.hostname !== env.ADMIN_EXPECTED_HOST) throw Error('HOST_ADMINISTRATIVO_NAO_CONFIRMADO');
    const connection = restoring ? { connectionString: url.href, max: 1 } : postgresConfig(url.href, env.PG_CA_FILE ? await readFile(env.PG_CA_FILE, 'utf8') : undefined);
    const pool = new pg.Pool(connection);
    try {
        if (command === 'apply-schema') {
            await applySchema(pool, { password: env.ORC_APP_PASSWORD, privateSchemaConfirmed: env.CONFIRM_ORC_NOT_EXPOSED === 'yes' });
        } else if (command === 'harden-existing') {
            await hardenExistingSchema(pool, { privateSchemaConfirmed: env.CONFIRM_ORC_NOT_EXPOSED === 'yes' });
        } else if (command === 'seed-demo') {
            if (!file || (mode && mode !== '--temporary-admin') || extra.length) throw new DemoSeedFailure('DEMO_ARGUMENTOS_INVALIDOS');
            const auth = new URL(env.SUPABASE_URL), project = /^([a-z0-9]+)\.supabase\.co$/.exec(auth.hostname)?.[1];
            const username = decodeURIComponent(url.username);
            if (!project || auth.href !== `https://${project}.supabase.co/` || url.pathname !== '/postgres' || (url.port && url.port !== '5432')
                || !(url.hostname === `db.${project}.supabase.co` && username === 'postgres'
                    || url.hostname.endsWith('.pooler.supabase.com') && username === `postgres.${project}`)) {
                throw new DemoSeedFailure('PROJETO_AUTH_E_POSTGRES_NAO_CORRESPONDEM');
            }
            const members = JSON.parse(file === '-' ? await text(process.stdin) : await readFile(file, 'utf8'));
            console.log(JSON.stringify(await seedHostedDemo(pool, auth.origin + '/auth/v1', members, { temporaryAdmin: mode === '--temporary-admin' })));
        } else if (command === 'backup') {
            const result = await exportLogicalBackup(pool, env.BACKUP_KEY_BASE64);
            await writeFile(file, result.archive, { flag: 'wx', mode: 0o600 });
            console.log(JSON.stringify({ codigo: 'BACKUP_LOGICO_ENCRIPTADO', sha256: result.sha256, counts: result.counts }));
        } else if (restoring) {
            console.log(JSON.stringify(await restoreLogicalBackup(pool, await readFile(file, 'utf8'), env.BACKUP_KEY_BASE64)));
        } else throw Error('COMANDO_ADMIN_INVALIDO');
    } finally { await pool.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run().catch(error => {
    if (process.argv[2] === 'seed-demo') {
        const codigo = error instanceof DemoSeedFailure ? error.message
            : error?.code === '42501' ? 'DEMO_ADMIN_SEM_ACESSO_INTEGRAL' : 'ADMINISTRACAO_NAO_CONFIRMADA';
        console.error(JSON.stringify({ codigo }));
    } else console.error('ADMINISTRACAO_NAO_CONFIRMADA: confira ambiente, permissoes e destino.');
    process.exitCode = 1;
});
