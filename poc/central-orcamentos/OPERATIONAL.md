# Hardening incremental e conexao operacional

Projeto de homologacao: mtz-homolog-central / ktinjxvpzhlqalucbeaa.
O proprietario informou que o schema foi instalado, vazio, com orc_app NOLOGIN.
Esta execucao nao consulta banco real, nao reaplica schema, nao habilita login,
nao cria contas Auth nem faz deploy. O arquivo schema.sql permanece inalterado.

## Tres alertas

1. users: habilitar RLS, mantendo SEM FORCE nessa tabela especifica. O helper
   resolve_actor e SECURITY DEFINER, pertence ao proprietario orc_owner e consulta
   o diretorio global privado por issuer/subject/active ANTES de existir orc.actor.
   O bypass normal do proprietario e intencional; orc_owner segue NOLOGIN e sem
   BYPASSRLS. Nao existe politica publica de leitura. orc_app nao tem SELECT em
   users. Mesmo com GRANT SELECT indevido, RLS sem politica nega linhas ao app.
   As seis tabelas operacionais continuam com FORCE RLS. Nao adicionar FORCE
   cegamente a users: isso pode impedir a autenticacao que a politica dependeria
   de conhecer. A correcao recusa users ja em FORCE, sem enfraquecer essa situacao.
2. tenant() e actor(): fixar search_path=pg_catalog,pg_temp por ALTER FUNCTION.
   Nao muda corpo, assinatura, SECURITY INVOKER ou permissoes. resolve_actor e
   lock_member ja possuem search_path fixo; nao foram reescritos.
3. Protecao de senhas vazadas: Supabase a oferece no Pro ou superior. No Free
   o alerta permanece como limitacao conhecida. Nao houve upgrade, mudanca no
   Auth ou nova integracao com terceiros para consultar senhas. Minimo de 12
   caracteres, senhas unicas/aleatorias, cadastro fechado e limites existentes
   continuam recomendados, mas NAO equivalem a deteccao de senhas comprometidas.

## Correcao futura, apenas apos autorizacao de SQL

Usar o processo administrativo seguro descrito em SCHEMA.md, no projeto correto,
com TLS verificado e sem expor credenciais no chat, Git ou historico do shell.
No ambiente desse processo: APP_ENV=homologation, CONFIRM_SYNTHETIC_ADMIN=yes,
CONFIRM_ORC_NOT_EXPOSED=yes (apos conferir o painel), ADMIN_DATABASE_URL,
ADMIN_EXPECTED_HOST e PG_CA_FILE se necessario. ORC_APP_PASSWORD NAO e requerido
por esta correcao, que nao modifica senha ou LOGIN da role.

No diretorio poc/central-orcamentos:
```powershell
node admin.mjs harden-existing
```

O comando valida marcador, proprietario/assinaturas esperados e users sem FORCE.
Usa uma transacao, com somente estas alteracoes de objetos:
```sql
ALTER TABLE orc.users ENABLE ROW LEVEL SECURITY;
ALTER FUNCTION orc.tenant() SET search_path=pg_catalog,pg_temp;
ALTER FUNCTION orc.actor() SET search_path=pg_catalog,pg_temp;
```
Se o operador ainda nao puder SET ROLE orc_owner, recebe acesso temporario sem
heranca/ADMIN adicional e ele e revogado ao final. Participacoes preexistentes
que ja permitam SET sao preservadas; um grant proprio ambiguo e recusado em vez
de reescrito. Erro provoca rollback do DDL e do grant; perda de resposta exige
verificar o catalogo antes de repetir. E idempotente no estado esperado.
Nao executar apply-schema novamente. Nao rodar seed-demo, convites ou INSERT.
Conferir apos aplicar: 7 tabelas com RLS, exatamente 6 com FORCE, paths fixos,
ACLs originais intactas e orc_app ainda NOLOGIN/NOBYPASSRLS.

## Habilitar a credencial operacional, separadamente

Requer autorizacao especifica para definir senha e habilitar LOGIN no projeto
real. O operador deve poder administrar orc_app; nao basta ser dono dos objetos.
Nao conceder orc_owner, SUPERUSER, CREATEROLE ou BYPASSRLS a orc_app.

1. Gerar senha exclusiva aleatoria de pelo menos 24 caracteres num gerenciador
   seguro. Nao reutilizar senhas dos vendedores e nao envia-la ao chat.
2. Abrir psql em conexao administrativa do painel Connect, com verify-full e
   CA correta do endpoint. Exemplo com valores NAO secretos a substituir:

```powershell
$env:PGSSLMODE='verify-full'
$env:PGSSLROOTCERT='CAMINHO_DA_CA_VERIFICADA'
psql -X -h HOST_ADMIN_REAL -p 5432 -d postgres -U USUARIO_ADMIN_REAL -W
```

3. Dentro do psql, ligar ON_ERROR_STOP e iniciar a transacao:
```text
\set ON_ERROR_STOP on
BEGIN;
\password orc_app
```
Digitar a senha operacional duas vezes no prompt, nunca em ALTER ROLE literal.
Somente se a definicao da senha for confirmada, continuar:
```sql
ALTER ROLE orc_app LOGIN;
COMMIT;
```
Em qualquer erro/cancelamento, executar ROLLBACK e nao habilitar LOGIN. O comando
psql password cifra a senha antes do SQL enviado, evitando plaintext em comandos
e logs de SQL. Nao pedir que o Codex receba/registre essa senha.
4. Conferir que so LOGIN/senha mudaram, preservando NOINHERIT/NOSUPERUSER,
   NOCREATEROLE/NOCREATEDB/NOBYPASSRLS e ausencia de participacao em orc_owner.
5. Testar a conexao restrita via TLS sem iniciar o aplicativo. Sem membros
   de teste autorizados no banco, um login no Auth nao concede acesso ao app.
   Se o teste falhar, nao afrouxar TLS nem usar credencial administrativa na API.

## DATABASE_URL e Render

Obter o Session Pooler no painel Connect do projeto correto, porta 5432. Usar
usuario orc_app.ktinjxvpzhlqalucbeaa e a senha EXCLUSIVA dessa role, nao a senha
postgres. Usar o hostname exato mostrado pelo painel; nao adivinhar seu prefixo.
Forma documental, nao valor pronto:
```text
postgresql://orc_app.ktinjxvpzhlqalucbeaa:SENHA_PERCENT_ENCODED@HOST_SESSION_POOLER_REAL:5432/postgres
```
Percent-encode de caracteres reservados deve ser feito somente no ambiente
seguro. Copiar a URL diretamente para DATABASE_URL no gerenciador do Render;
nao envia-la ao chat nem inclui-la em arquivos rastreados. Sem sslmode/options
na URL: a API exige rejectUnauthorized=true e PG_CA_FILE quando necessario.
Uma conexao direta IPv6 pode usar orc_app em db.PROJECT.supabase.co, se suportada,
sem contratar adicional IPv4; o Session Pooler e a alternativa no Free.

Manter APP_ENV=homologation, DEPLOYMENT_TARGET=render, origem nativa derivada
do ambiente Render, SUPABASE_URL=https://ktinjxvpzhlqalucbeaa.supabase.co,
SUPABASE_AUDIENCE=authenticated, algoritmo da chave ativa e publishable key no
servidor. Nunca fornecer ADMIN_DATABASE_URL/service_role ao processo da API.
Configuracao de servico e proxy em RENDER.md; Site/Redirect URLs em AUTH.md.
Salvar variaveis no painel pode iniciar deploy conforme a opcao escolhida:
nao fazer isso sem autorizacao; preparar a configuracao nao e publicacao.

## Evidencias e limites

npm run test:operational: 5 cenarios focais aprovados (6 incluindo agrupador),
zero reprovados. PostgreSQL real LOCAL e fixtures ficticias: NOLOGIN, rollback
injetado, RLS sem alterar registros, grant temporario revogado, idempotencia,
identidade antes do ator, acesso cruzado/revogado recusado, SELECT privado
negado inclusive com grant temporario, search_path malicioso sem efeito.
O teste habilita LOGIN apenas na role do cluster local de ensaio para demonstrar
conexao; nao altera Supabase nem contas reais. Relatorio em reports/operational.
Nao repetidos testes gerais de calculos/PDF/salvamento. Nenhum deploy ou push.
Backup automatico nao foi acrescentado; a limitacao do Free permanece explicita.

Referencias oficiais verificadas:
- https://www.postgresql.org/docs/17/ddl-rowsecurity.html
- https://www.postgresql.org/docs/17/app-psql.html
- https://supabase.com/docs/guides/auth/password-security
- https://supabase.com/docs/guides/database/connecting-to-postgres
