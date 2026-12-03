import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { applySchema, hardenExistingSchema, seedHostedDemo } from './admin.mjs';
import { startCluster } from './cluster.mjs';
import { canonical, dto, genesis, ids } from './fixture.mjs';
import { createService } from './service.mjs';

const issuer = 'https://auth.example.invalid/auth/v1';
const emails = ['alpha@example.invalid', 'beta@example.invalid', 'gamma@example.invalid'];
const members = emails.map((email, i) => ({ company: i === 2 ? 'B' : 'A', email }));
const subjects = [ids.alice, ids.bob, ids.carol];
const permissions = ['ler_propostas', 'ler_aplicativo', 'criar_proposta', 'editar_proposta'];

test('Recusa distribuicao diferente de 2+1 e e-mails repetidos antes de conectar', async () => {
    await assert.rejects(seedHostedDemo(null, issuer, members.map(m => ({ ...m, company: 'A' }))), /DEMO_EXIGE_DOIS_MEMBROS_A_E_UM_B/);
    await assert.rejects(seedHostedDemo(null, issuer, [members[0], members[1], { ...members[2], email: emails[0].toUpperCase() }]), /DEMO_EMAIL_DUPLICADO/);
});

test('Seed atomico em PostgreSQL local com FORCE RLS e somente identidades Auth existentes', { timeout: 90000 }, async t => {
    const cluster = await startCluster(), admin = new pg.Pool({ connectionString: cluster.adminUrl });
    const password = 'seed-demo-local-test-password';
    const appUrl = new URL(cluster.adminUrl); appUrl.username = 'orc_app'; appUrl.password = password;
    const appPool = new pg.Pool({ connectionString: appUrl.href });
    const managedUrl = new URL(cluster.adminUrl); managedUrl.username = 'demo_seed_admin'; managedUrl.password = password;
    const managed = new pg.Pool({ connectionString: managedUrl.href });
    const temporaryAdmin = { temporaryAdmin: true };
    t.after(async () => { try { await managed.end(); await appPool.end(); await admin.end(); } finally { await cluster.stop(); } });
    await applySchema(admin, { password, privateSchemaConfirmed: true });
    await hardenExistingSchema(admin, { privateSchemaConfirmed: true });
    await admin.query(`CREATE SCHEMA auth; CREATE TABLE auth.users
        (id uuid PRIMARY KEY, email text NOT NULL, deleted_at timestamptz, is_anonymous boolean)`);
    for (const [i, email] of emails.entries()) {
        await admin.query('INSERT INTO auth.users VALUES($1,$2,NULL,false)', [subjects[i], email]);
    }
    await admin.query(`CREATE ROLE demo_seed_admin LOGIN NOSUPERUSER BYPASSRLS INHERIT PASSWORD '${password}';
        GRANT USAGE ON SCHEMA orc,auth TO demo_seed_admin;
        GRANT SELECT ON ALL TABLES IN SCHEMA orc TO demo_seed_admin;
        GRANT SELECT (id,email,deleted_at,is_anonymous) ON auth.users TO demo_seed_admin;
        GRANT orc_owner TO demo_seed_admin WITH ADMIN TRUE, SET FALSE, INHERIT FALSE`);
    const grants = async () => (await admin.query(`SELECT
        ARRAY(SELECT to_jsonb(m)::text FROM pg_auth_members m WHERE member IN ('demo_seed_admin'::regrole,'orc_app'::regrole) ORDER BY oid) AS memberships,
        ARRAY(SELECT jsonb_build_array(c.relname, c.relrowsecurity,c.relforcerowsecurity,c.relacl,
            pg_catalog.has_any_column_privilege('demo_seed_admin',c.oid,'INSERT'),
            ARRAY(SELECT COALESCE(a.attacl::text,'{}') FROM pg_attribute a
                WHERE a.attrelid=c.oid AND a.attnum>0 ORDER BY a.attnum))::text
            FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='orc' AND c.relkind='r' ORDER BY c.relname) AS acl`)).rows[0];
    const original = await grants();
    const counts = async () => (await admin.query(`SELECT ARRAY[(SELECT count(*)::int FROM orc.companies),
        (SELECT count(*)::int FROM orc.users),(SELECT count(*)::int FROM orc.members),(SELECT count(*)::int FROM orc.state),
        (SELECT count(*)::int FROM orc.journal),(SELECT count(*)::int FROM orc.receipts),(SELECT count(*)::int FROM orc.audit)] AS counts`)).rows[0].counts;

    await t.test('Identidade ausente e role operacional recusadas, sem inserir registros', async () => {
        await assert.rejects(seedHostedDemo(admin, issuer, [members[0], members[1], { company: 'B', email: 'missing@example.invalid' }]), /DEMO_IDENTIDADES_AUTH_NAO_CONFIRMADAS/);
        await assert.rejects(seedHostedDemo(appPool, issuer, members), { code: '42501' });
        assert.deepEqual(await counts(), [0, 0, 0, 0, 0, 0, 0]);
    });
    await t.test('Usuario preexistente impede seed; nenhuma linha e sobrescrita', async () => {
        await admin.query('INSERT INTO orc.users(id,issuer,subject) VALUES($1,$2,$3)', [ids.denied, issuer, ids.denied]);
        await assert.rejects(seedHostedDemo(managed, issuer, members, temporaryAdmin), /DEMO_EXIGE_BASE_VAZIA/);
        assert.deepEqual(await counts(), [0, 1, 0, 0, 0, 0, 0]);
        assert.deepEqual(await grants(), original);
        await admin.query('DELETE FROM orc.users WHERE id=$1', [ids.denied]);
    });
    await t.test('Exige acesso preexistente adequado e preserva INSERT previamente concedido', async () => {
        await assert.rejects(seedHostedDemo(managed, issuer, members), { code: '42501' });
        await assert.rejects(seedHostedDemo(appPool, issuer, members, temporaryAdmin), /DEMO_ADMIN_SEM_BYPASS_PREEXISTENTE/);
        await admin.query('GRANT INSERT (id) ON orc.companies TO demo_seed_admin');
        try {
            const existing = await grants();
            await assert.rejects(seedHostedDemo(managed, issuer, members, temporaryAdmin), /DEMO_INSERT_PREEXISTENTE_REQUER_REVISAO/);
            assert.deepEqual(await grants(), existing);
        } finally { await admin.query('REVOKE INSERT (id) ON orc.companies FROM demo_seed_admin'); }
        assert.deepEqual(await grants(), original);
    });
    await t.test('Sem autoridade para SET ROLE ou ADMIN OPTION o procedimento para sem conceder acesso', async () => {
        await admin.query('GRANT orc_owner TO demo_seed_admin WITH ADMIN FALSE');
        try {
            const existing = await grants();
            await assert.rejects(seedHostedDemo(managed, issuer, members, temporaryAdmin), /DEMO_ADMIN_SEM_AUTORIDADE_ORC_OWNER/);
            assert.deepEqual(await grants(), existing);
            assert.deepEqual(await counts(), [0, 0, 0, 0, 0, 0, 0]);
        } finally { await admin.query('GRANT orc_owner TO demo_seed_admin WITH ADMIN TRUE'); }
        assert.deepEqual(await grants(), original);
    });
    await t.test('Falha depois dos primeiros INSERTs desfaz todos os registros e grants', async () => {
        await admin.query('ALTER TABLE orc.members ADD CONSTRAINT seed_test_fail CHECK (false)');
        try {
            await assert.rejects(seedHostedDemo(managed, issuer, members, temporaryAdmin), { code: '23514', constraint: 'seed_test_fail' });
            assert.deepEqual(await counts(), [0, 0, 0, 0, 0, 0, 0]);
            assert.deepEqual(await grants(), original);
        } finally { await admin.query('ALTER TABLE orc.members DROP CONSTRAINT seed_test_fail'); }
    });
    await t.test('Grava 2+1 com genesis canonico e sem manter privilegios temporarios', async () => {
        const outcome = await seedHostedDemo(managed, issuer, members, temporaryAdmin);
        assert.deepEqual(outcome, { codigo: 'DEMO_CRIADA_E_VALIDADA', empresaA: 2, empresaB: 1, acessoTemporarioRevogado: true });
        assert.deepEqual(await counts(), [2, 3, 3, 2, 0, 0, 0]);
        assert.deepEqual(await grants(), original);
        const { rows } = await admin.query('SELECT id,policy,genesis_text,revision,snapshot_text FROM orc.companies JOIN orc.state ON id=tenant_id ORDER BY id');
        assert.deepEqual(rows, ['A', 'B'].map(company => ({ id: ids[company], policy: company === 'A' ? 'mtz-gerencial-v2-20:1' : null,
            genesis_text: canonical(genesis(company)), revision: 0, snapshot_text: canonical(genesis(company)) })));
        await assert.rejects(seedHostedDemo(managed, issuer, members, temporaryAdmin), /DEMO_EXIGE_BASE_VAZIA/);
        assert.deepEqual(await counts(), [2, 3, 3, 2, 0, 0, 0]);
    });
    await t.test('Os tres vinculos tem permissoes corretas e nao veem a outra empresa', async () => {
        const service = createService(appPool);
        for (const [i, subject] of subjects.entries()) {
            const identity = { issuer, subject }, company = members[i].company, other = company === 'A' ? 'B' : 'A';
            const { empresas } = await service.me(identity);
            assert.deepEqual(empresas.map(e => ({ id: e.id, permissions: e.permissions })), [{ id: ids[company], permissions }]);
            assert.equal((await service.read(identity, ids[company])).revisao, 0);
            await assert.rejects(service.read(identity, ids[other]), { status: 403 });
        }
        await assert.rejects(service.execute({ issuer, subject: ids.carol }, ids.B, {
            tipo: 'proposta.criar.v1', operacaoId: 'teste-b', revisaoEsperada: 0, dadosTexto: canonical(dto()),
        }), { code: 'POLITICA_EMPRESA_NAO_SUPORTADA', status: 409 });
        assert.deepEqual(await counts(), [2, 3, 3, 2, 0, 0, 0]);
    });
});
