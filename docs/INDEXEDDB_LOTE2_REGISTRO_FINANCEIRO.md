# Lote 2: registro monetario exclusivamente sintetico

Data: 2026-10-29. Sem ativacao, migracao de dados reais ou publicacao.

## Fronteira implementada

`financial-command-registry.mjs` exporta `criarGatewayFinanceiroDeEnsaio`.
Exige `ensaioSintetico: true`, banco com prefixo
`mtz-idb-fundacao-lote1-teste-financeiro-`, identidade `ensaio-financeiro:`
e provedor confiavel de ator autorizado. Nao e importado pelo index nem pelas abas.
Configuracao, registro e provedor de autorizacao sao capacidades do bootstrap;
nao devem ser expostos a formularios ou recebidos como objetos do usuario.

| Comando | Regra pura | Permissao |
| --- | --- | --- |
| receber.registrar.v1 | receber | alterar_pagamento |
| pagar.pagar.v1 | pagar | pagar_conta |
| receber.estornar.v1 | estornar_recebimento | alterar_pagamento |
| pagar.estornar.v1 | estornar_pagamento | estornar_pagamento_conta |
| receber.conciliar.v1 | conciliar_recebimento | conciliar_pagamento |
| receber.desconsiderar.v1 | desconciliar_recebimento | desconsiderar_conciliacao |
| pagar.conciliar.v1 | conciliar_pagamento | conciliar_pagamento_conta_pagar |
| pagar.desconsiderar.v1 | desconciliar_pagamento | desconsiderar_conciliacao_conta_pagar |

Os DTOs sao texto JSON estrito: referencias e intencao do usuario (valor da
operacao, data bancaria, motivo e comprovante validado pela regra original).
Nao aceitam saldo final, snapshot, historico, assinatura, autor ou timestamp da
operacao. Metadados e snapshot de origem sao fornecidos pela autoridade.
Preparadores e seis construtores existentes reconstroem os candidatos. Nenhum
executor legado completo e invocado dentro de transacao IndexedDB.

O espelho financeiro passa de 173 a 175 declaracoes, adicionando somente o
fechamento das provas de criacao AP. Seus corpos sao extraidos literalmente de
transaction-services.js. O novo espelho de catalogos contem sete declaracoes
literais de migrations.js, sem executar migracao ou alterar essa fonte.

## Validacao global do perfil de ensaio

Os sete gates do codec executam a mesma validacao integral e fechada do perfil,
nao validadores que simplesmente retornam true para dominios nao integrados.
Inclui reconciliacao AR/AP e conciliacoes originais, validacao completa de
restauracao dos catalogos, recomputacao das assinaturas dos catalogos, evidencias
de criacao AP, identidades de parcelas, operacoes primarias unicas e auditorias AP
orfas. Valida a origem, candidato e replay persistido antes de fornecer resultado.

Campos futuros JSON seguros permanecem preservados; nao se inferem vinculos por
nome. JSON e validado antes de qualquer travessia de objetos; entradas publicas
nao textuais e tokens nao emitidos pelo gateway sao rejeitados sem introspeccao.

O perfil recusa expressamente:

- Propostas, conversoes, estoque, transportes, checklists e usuarios nao vazios.
- Encargos 7A e locacoes operacionais; locacoes documentais sem AR unica.
- Reclassificacoes historicas AP, mesmo quando possam ser legitimas.

Esta ultima restricao e importante: a matriz legada AP de reclassificacao compara
`estadoFinalConta` (inclusive parcelas, saldos e atualizadoEm) com o estado atual.
Nao e uma validacao de cadeia posterior equivalente a de AR. Usar apenas o
validador estrutural AP deixaria essas evidencias sem comprovacao global; aplicar
diretamente aquela matriz poderia rejeitar pagamentos posteriores legitimos.
Nao se enfraqueceu nem se reescreveu essa regra financeira neste pedido. O gate
recusa o perfil ate existir um reconciliador historico AP compartilhado e testado.

Criacao, reclassificacao, operacoes administrativas, conversao e operacoes dos
Lotes 3-7 nao sao comandos registrados neste novo registro. A API parcial antiga
`criarRegistroFinanceiroDeEnsaio` foi preservada; ela nao ativa este registro.

## Transacao e resultados

Raiz, journal, auditoria e recibo sao confirmados na mesma transacao nativa,
incluindo a leitura da identidade/epoca no store controle. O controle e escrito
somente na inicializacao, nao em cada operacao monetaria. Revisao esperada e
validada no contexto transacional. Sucesso depende de oncomplete, nunca de
onsuccess de uma escrita isolada. Nenhuma publicacao ou sincronizacao existe.

Permissoes sao verificadas no preparo, execucao, antes das escritas e novamente
antes de entregar o snapshot confirmado. Revogacao apos o agendamento das
escritas pode coexistir com commit ja confirmado: devolve
ESTADO_CONFIRMADO_REQUER_RECUPERACAO, sem snapshot/publicacao e sem rollback
inseguro. Recuperar o recibo exige autorizacao novamente.

Recibo proprio integro permite OPERACAO_JA_CONCLUIDA. Prova historica integral
sem recibo permite OPERACAO_HISTORICA_RECONHECIDA, sem nova revisao, recibo,
auditoria ou chamadas de mutacao dos stores. Isso nao promete zero I/O fisico do
navegador: a consulta ocorre dentro de transacao nativa. Evidencias contraditorias
ou adulteracao dos stores exigem recuperacao antes de sucesso idempotente.

## Evidencias e reproducao

Harness externo: ../_external-tests/indexeddb-registro-financeiro-20261029/.
Nao consta do Git do aplicativo. Nenhum servidor de nuvem e acessado. Chrome
headless/Playwright usa contexto descartavel, loopback e IndexedDB nativo. O
relogio e fixado exclusivamente para comparar os mesmos timestamps com o legado;
nao ha simulacao de persistencia no gateway ou no aplicativo.

`prepare-fixtures.cjs` constroi catalogos por seus redutores reais e contas e
operacoes pelos executores legados em VM sintetica com I/O externo de teste.
Os resultados completos sao comparados aos commits IndexedDB; estes nao chamam
os executores legados. Incluem parciais/totais, estornos, os quatro comandos de
conciliacao, IDs numericos/textuais/001/UUID/hifen e coexistencia de 1 e texto 1.
Tambem se comparam projecoes de fluxo e consolidado. Journal/recibos nativos sao
reconciliados entre si; nao se afirma que o legado possui o mesmo recibo IndexedDB.

`build.cjs --check` verifica os dois espelhos por corpos/SHA-256. Os resultados
por cenario ficam em browser-results.json e historical-domain-regression-results.json.

| Cobertura final, sem somar reexecucoes | Aprovados | Reprovados |
| --- | ---: | ---: |
| Paridade integral dos snapshots gravados pelo legado e IndexedDB | 55 | 0 |
| Reconhecimento historico dos oito comandos, zero mutacoes | 8 | 0 |
| Adversariais do registro e falhas dos stores | 30 | 0 |
| Duas abas (conflito e reconhecimento) e excecoes do navegador | 3 | 0 |
| Regressao focal das provas historicas financeiras | 20 | 0 |
| Total | 116 | 0 |

A execucao completa principal teve 94 aprovacoes. A focal posterior teve 33,
das quais duas adicionam duplo clique e abort depois de onsuccess/antes de
oncomplete; as outras 31 sao reexecucoes e nao entram novamente no total.
Os 20 testes de regressao salvaram resultados novos sem sobrescrever evidencias
da etapa anterior. Relatorio focal: browser-focal-results.json.

As fixtures conferem tambem cada candidato contra a gravacao efetivamente
solicitada pelo executor legado no harness. O SHA-256 de fixtures.json e
38958b840e6c5067429d725ae0d601aafe5fd89205a62ba1ddd7b2d4cc8adcd8.
Os 175 corpos financeiros e sete corpos de catalogos foram conferidos pelo
gerador --check; node --check e git diff --check aprovados.

## Dependencias e decisao

O registro e os ensaios dos oito comandos estao implementados. O Lote 2 ainda
NAO esta concluido como fronteira financeira geral para toda a base real: falta
o reconciliador historico AP descrito acima e a composicao dos validadores dos
outros dominios, sem perfis artificiais de aprovacao. Nao liberar importacao real,
ativacao ou Lote 3 automaticamente com base neste registro restrito.

Nao foi demonstrado novo P0/P1 no perfil exercitado. Limitacoes: replay completo
tem custo crescente, modulo gerado exige verificacao mecanica em cada mudanca,
e IndexedDB/permissoes locais nao autenticam pessoas nem protegem contra um
administrador que controle o navegador. Autoridade unica no aplicativo, clientes
antigos, sincronizacao, retencao e identidade verificavel continuam dependencias
da migracao futura; este lote nao oferece essas garantias.

Nenhum arquivo rastreado foi alterado nesta continuacao. Cache Transaction
Services permanece 2.59; os modulos inativos nao sao carregados pelo index.
Orcamentos, novas reservas e 7A permanecem bloqueados. Sem git add, commit ou push.
