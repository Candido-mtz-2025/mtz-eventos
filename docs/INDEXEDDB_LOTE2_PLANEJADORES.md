# Continuacao focal do Lote 2: candidatos financeiros compartilhados

## Estado atual

Esta nota atualiza o relato historico INDEXEDDB_LOTE2.md (entrega de 131
declaracoes). O artefato agora tem 150 declaracoes. IndexedDB continua inativo;
nenhuma aba ou escritor foi conectado ao gateway. Orcamentos, novas reservas
pelo atalho legado e aprovacoes 7A continuam bloqueados.

Foram separados seis construtores de candidatos. Nao se declara que todos os
planejadores publicos de comandos monetarios ou todo o Lote 2 estejam concluidos.

## Extracao realmente compartilhada

Os corpos de construcao entre `const candidato` e `const candidatoCanonico`
foram movidos intactos, por AST, para funcoes internas de transaction-services.js:

| Construtor | Executor consumidor |
| --- | --- |
| construirCandidatoRecebimentoFinanceiroInterno | executarRecebimentoLocacaoTransacional |
| construirCandidatoPagamentoFinanceiroInterno | executarPagamentoContaPagarTransacional |
| construirCandidatoEstornoRecebimentoFinanceiroInterno | executarEstornoRecebimentoTransacional |
| construirCandidatoEstornoPagamentoFinanceiroInterno | executarEstornoPagamentoContaPagarTransacional |
| construirCandidatoConciliacaoReceberFinanceiroInterno | executarRegistroConciliacaoFinanceira |
| construirCandidatoConciliacaoPagarFinanceiroInterno | executarRegistroConciliacaoPagamentoPagar |

Os dois ultimos atendem conciliacao e desconsideracao. Cada executor chama a
mesma funcao interna; nao ficou uma segunda versao manual do bloco no executor.
O modulo ESM inativo e regenerado mecanicamente desses mesmos corpos, com
manifesto SHA-256. A fonte unica de manutencao permanece transaction-services.js.
O espelho gerado nao pode receber edicoes manuais; `build.cjs --check` deve passar
sempre que a origem mudar. Nao ha eval ou executor completo no artefato.

Cada construtor recebe contexto INTERNO ja preparado, clona a raiz e opera
somente nesse candidato. Retorna a falha original ou `{planejado:true,valores}`.
`valores` devolve candidato e locais que a orquestracao original usa depois,
como assinatura/referencias e saldos. Os contextos nunca sao DTOs aceitos de
formularios. Nao existe endpoint ou comando que aceite esses contextos externos.

O codigo moveu formulas, limites, cronologia aplicavel ao candidato, resolucao,
vinculos, parcelas, historicos, auditoria e evidencias, sem reescreve-los. As
checagens anteriores ao candidato continuam no mesmo lugar nos executores.
Leitura, autorizacao, idempotencia legada, persistencia, publicacao, sync e
renderizacao NAO entraram nos construtores.

## Dependencia ainda bloqueante para comandos IndexedDB

Um construtor de candidato nao e, sozinho, um planejador completo de comando.
Em especial, o recebimento ainda recebe locais autoritativos calculados antes,
como recebidoAnteriorCentavos, valorRecebidoNormalizado, totalNormalizado e
assinatura. Esses valores NAO podem vir do navegador. O estorno AR depende de
alvoInicial e assinatura. As conciliacoes usam alvo/original, tipo e assinatura
previamente reconciliados. AP usa entrada validada e valor monetario normalizado.

Para registrar os comandos, falta separar os PREPARADORES desses contextos:

1. Validacao do DTO/proveniencia e resolucao contra a raiz da transacao.
2. Reconciliacao financeira completa da origem e evidencias preexistentes.
3. Calculo interno de todos os locais/assinaturas, sem aceitar saldos finais.
4. Reconhecimento de operacoes importadas/colisoes e regras idempotentes de cada
   dominio, alem do recibo da autoridade. Nao substituir isso pelo simples replay
   de um operacaoId nem reconstruir uma operacao ja confirmada.
5. Construcao pelos seis nucleos agora compartilhados e validacao integral final.

Extrair somente o bloco de mutacao nao autoriza omitir as checagens que ainda
antecedem esses blocos. A menor continuacao e mover preparadores puros por dominio,
mantendo-os tambem chamados pelos executores legados e comparando suas falhas.
Criacao de contas, reclassificacoes e administrativos completos tambem continuam
fora do registro monetario deste lote, conforme o registro parcial existente.

Nenhum comando monetario foi registrado. Apenas catalogo.operar.v1 permanece
preparado para ensaio. O gateway padrao e inativo; a validacao global continua
bloqueada pelos dominios incompletos. Nao foram inventados callbacks de sucesso
de persistencia, nem invocados executores legados dentro de redutores IndexedDB.

## Prova executada

Harness externo: ../_external-tests/indexeddb-lote2-20261029/.

- baseline-planners/ guarda as fontes ANTERIORES desta continuacao, sem mudar as
  evidencias previas. planner-extraction.json registra entradas, saidas e hash de
  cada bloco original. extract-planners.cjs e a transformacao mecanica utilizada.
- planner-parity.cjs compara a versao anterior com a refatorada: retorno completo,
  raiz, snapshot persistido e efeitos do harness. Tambem captura os contextos
  INTERNOS em memoria sintetica e executa os construtores do ESM diretamente,
  verificando candidato completo e ausencia de mutacao do contexto de origem.
- Os mocks de I/O existem SOMENTE no harness externo, para executar os caminhos
  legados sinteticamente. Nao integram aplicativo, construtores ou IndexedDB.

Resultados desta continuacao:

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Equivalencia anterior/refatorado e construtores isolados | 33 | 0 |
| Regressao focal dos nucleos financeiros extraidos | 31 | 0 |
| Regressao AP/conciliacao diretamente afetada | 29 | 0 |
| Browser/gateway e redutor real de catalogo | 9 | 0 |
| Total | 102 | 0 |

A equivalencia cobre pagamentos/recebimentos parciais e totais; estornos parciais
e totais; conciliacao/desconsideracao nos dois dominios; IDs numericos/textuais,
001, UUID e hifen; vinculo com locacao; campos futuros; idempotencia; falhas de
leitura, escrita, confirmacao e publicacao. Compara referencias, parcelas,
classificacao, snapshots, proveniencia, historicos e auditoria, nao apenas totais.

Os 9 testes de browser continuam sendo do comando REAL de catalogo em fixture
vazia fora do dominio financeiro: duas abas, conflito, resposta perdida e rollback
dos quatro stores de dados mais controle. NAO comprovam concorrencia ou recibos
de comandos monetarios ainda nao registrados. O retorno idempotente monetario
foi executado no caminho legado, nao num redutor monetario inexistente.

node --check, geracao --check e git diff --check aprovados. Nao se repetiram
suites gerais ou testes visuais das abas sem impacto demonstrado.

## Arquivos e cache

- transaction-services.js: seis construtores internos e seis chamadas substitutas.
- financial-kernels.generated.mjs: regenerado, 150 declaracoes, sem executor/I/O.
- index.html: somente cache Transaction Services 2.57 -> 2.58 nesta continuacao.
- Este documento. Nenhum arquivo de persistencia, permissao ou migracao alterado.

## Decisao

Nao foi comprovado novo P0/P1 nos cenarios executados. Continuam bloqueantes a
preparacao autoritativa de comandos e a validacao global completa para a futura
ativacao. Nao declarar o Lote 2 completo nem autorizar o Lote 3 com base apenas
nesses construtores. O espelho gerado e uma dependencia de manutencao que exige
manifesto atualizado e equivalencia antes de qualquer uso.

Nao houve dados reais, ativacao, migracao, git add, commit, push ou publicacao.
POCs/Desktop, 7A, dq, patches e evidencias anteriores foram preservados.
