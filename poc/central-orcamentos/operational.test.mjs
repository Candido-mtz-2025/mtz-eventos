import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { decodeJwt } from 'jose';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createLab } from './lab.mjs';
import { hardenExistingSchema } from './admin.mjs';
import { createService } from './service.mjs';
test('Hardening incremental local, sem reaplicar schema ou consultar Supabase', { timeout: 90000 }, async t => {
    const lab = await createLab(), results = []; let operator;
    t.after(async () => { await operator?.end(); await lab.stop(); const out = new URL('./reports/operational/', import.meta.url);
        await mkdir(out, { recursive: true }); await writeFile(new URL('resultado.json', out), JSON.stringify({ externalSupabase: false, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length, results }, null, 2)); });
    const check = (name, fn) => t.test(name, async () => { try { await fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); throw e; } });
    const root = lab.db.owner, app = lab.db.pool, password = randomBytes(32).toString('hex');
    await root.query("CREATE ROLE operation_admin LOGIN CREATEROLE NOSUPERUSER NOINHERIT PASSWORD '" + password + "'");
    await root.query('GRANT orc_owner TO operation_admin WITH ADMIN TRUE');
    await root.query('GRANT orc_owner TO operation_admin WITH SET FALSE');
    await root.query('GRANT orc_owner TO operation_admin WITH INHERIT FALSE');
    const target = new URL(root.options.connectionString); target.username = 'operation_admin'; target.password = password;
    operator = new pg.Pool({ connectionString: target.href, max: 1 });
    await root.query('ALTER ROLE orc_app NOLOGIN');
    const before = (await root.query('SELECT * FROM orc.users ORDER BY id')).rows;
    await check('NOLOGIN e confirmacao de privacidade preservados', async () => {
        const denied = new pg.Client({ connectionString: app.options.connectionString });
        try { await assert.rejects(denied.connect(), e => e.code === '28000'); } finally { await denied.end(); }
        await assert.rejects(hardenExistingSchema(operator), /CONFIRMAR_ORC/);
        assert.equal((await root.query("SELECT relrowsecurity AS rls FROM pg_class WHERE oid='orc.users'::regclass")).rows[0].rls, false);
    });
    await check('Falha apos ENABLE RLS causa rollback do DDL e grant temporario', async () => {
        const failing = { connect: async () => { const db = await operator.connect(); return {
            query: (sql, ...args) => sql.startsWith('ALTER FUNCTION orc.actor()') ? Promise.reject(Error('FALHA_SINTETICA')) : db.query(sql, ...args), release: () => db.release() }; } };
        await assert.rejects(hardenExistingSchema(failing, { privateSchemaConfirmed: true }), /FALHA_SINTETICA/);
        assert.equal((await root.query("SELECT relrowsecurity AS rls FROM pg_class WHERE oid='orc.users'::regclass")).rows[0].rls, false);
        assert.equal((await root.query("SELECT count(*)::int AS n FROM pg_auth_members WHERE grantor='operation_admin'::regrole AND roleid='orc_owner'::regrole")).rows[0].n, 0);
    });
    await check('Incremento habilita RLS sem FORCE em users, fixa paths e nao habilita login', async () => {
        await hardenExistingSchema(operator, { privateSchemaConfirmed: true });
        assert.deepEqual((await root.query("SELECT relrowsecurity AS enabled,relforcerowsecurity AS forced FROM pg_class WHERE oid='orc.users'::regclass")).rows[0], { enabled: true, forced: false });
        assert.equal((await root.query("SELECT rolcanlogin FROM pg_roles WHERE rolname='orc_app'")).rows[0].rolcanlogin, false);
        for (const f of (await root.query("SELECT proconfig,prosecdef FROM pg_proc WHERE oid IN ('orc.tenant()'::regprocedure,'orc.actor()'::regprocedure)")).rows) {
            assert.ok(f.proconfig.some(c => c === 'search_path=pg_catalog, pg_temp')); assert.equal(f.prosecdef, false);
        }
        assert.equal((await root.query("SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='orc' AND relforcerowsecurity")).rows[0].n, 6);
        assert.deepEqual((await root.query('SELECT * FROM orc.users ORDER BY id')).rows, before);
        assert.equal((await root.query("SELECT count(*)::int AS n FROM pg_auth_members WHERE grantor='operation_admin'::regrole AND roleid='orc_owner'::regrole")).rows[0].n, 0);
        await hardenExistingSchema(operator, { privateSchemaConfirmed: true });
    });
    await check('Ativacao exclusivamente local permite helper e isolamento; users segue inacessivel', async () => {
        await root.query('ALTER ROLE orc_app LOGIN');
        const service = createService(app), identity = async name => { const p = decodeJwt(await lab.tokenFor(name)); return { issuer: p.iss, subject: p.sub }; };
        assert.equal((await service.me(await identity('alice'))).empresas[0].id, lab.ids.A);
        assert.equal((await service.read(await identity('alice'), lab.ids.A)).revisao, 0);
        await assert.rejects(service.read(await identity('alice'), lab.ids.B), e => e.code === 'PERMISSAO_NEGADA');
        await assert.rejects(service.read(await identity('revoked'), lab.ids.A), e => e.code === 'PERMISSAO_NEGADA');
        await assert.rejects(app.query('SELECT * FROM orc.users'), e => e.code === '42501');
        const expected = (await identity('alice'));
        await root.query('BEGIN');
        try {
            await root.query('GRANT SELECT ON orc.users TO orc_app'); await root.query('SET LOCAL ROLE orc_app');
            await root.query("SELECT set_config('orc.actor','',true)");
            assert.equal((await root.query('SELECT count(*)::int AS n FROM orc.users')).rows[0].n, 0);
            assert.equal((await root.query('SELECT orc.resolve_actor($1,$2) AS id', [expected.issuer, expected.subject])).rows[0].id, lab.ids.alice);
        } finally { await root.query('ROLLBACK'); }
    });
    await check('Search_path do chamador nao mascara current_setting dos helpers', async () => {
        await root.query('CREATE SCHEMA spoof'); await root.query('GRANT USAGE ON SCHEMA spoof TO orc_app');
        await root.query("CREATE FUNCTION spoof.current_setting(text,boolean) RETURNS text LANGUAGE sql AS 'SELECT ''22222222-2222-4222-8222-222222222222''' ");
        const db = await app.connect();
        try {
            await db.query('BEGIN'); await db.query('SET LOCAL search_path=spoof,pg_catalog');
            await db.query("SELECT pg_catalog.set_config('orc.actor',$1,true),pg_catalog.set_config('orc.tenant',$2,true)", [lab.ids.alice, lab.ids.A]);
            assert.deepEqual((await db.query('SELECT orc.actor() AS actor,orc.tenant() AS tenant')).rows[0], { actor: lab.ids.alice, tenant: lab.ids.A });
        } finally { await db.query('ROLLBACK'); db.release(); }
    });
});
