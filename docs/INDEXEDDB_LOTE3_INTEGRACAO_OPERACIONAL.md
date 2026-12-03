# Lote 3: integracao operacional parcial

Data: 2026-10-30. Base HEAD/main/origin/main:
`8688d827fb338a0c7582a2cbe37ea12c464cc8cb`.

## Decisao

Lote 3 NAO encerrado. Nenhum comando novo registrado no gateway. IndexedDB
continua inativo nas abas. Foram resolvidos o versionamento do construtor de
devolucao e um contrato conservador de continuidade entre checkpoints arquivados.
A validacao global operacional e os candidatos completos de reserva/liberacao/
cancelamento ainda nao estao integrados nem comprovados. Nao iniciar Lote 4.

## Dependencias resolvidas

### Construtor compartilhado v1/v2

`construirCandidatoDevolucao` recebe versao explicita do snapshot, com padrao 1.
O executor legado nao opta por v2 automaticamente. O modo 1 rejeita snapshot de
origem v2, evitando downgrade silencioso. O modo 2 constroi o snapshot tipado
internamente, sem callback de interface ou snapshot final enviado pelo cliente.

`criarSnapshotReservaTipadoV2Interno` e compartilhado pelo construtor e pelo
modulo de identidade. A implementacao anterior de montagem v2 foi removida do
modulo ESM para evitar duas regras independentes. Equipamentos, locacao,
proposta, reserva e itens preservam referencias tipadas. Campos futuros dos
snapshots v2, periodos, grupos e itens sao preservados a partir do registro
autoritativo; os campos canonicos sao recalculados. O periodo usa uma unica
funcao compartilhada com v1, sem passar os IDs pelo agrupamento textual v1.

Historicos anteriores nao sao mais truncados pelo construtor. O preparador
diagnostico legado conserva seu bloqueio anterior para historicos longos; o
preparador v2 aceita e preserva as 300 entradas exercitadas, acrescentando uma.
Nenhuma mudanca em valores, calculo de pendencias, avarias, status de retorno,
assinatura original de devolucao ou regras financeiras foi introduzida.

No modo v2, um snapshot v1 de origem comprovada e arquivado integralmente em
`snapshotLegadoPreservado` do candidato. Isso ocorre somente na construcao
isolada explicita; nenhum dado real e reserializado ou migrado.

### Continuidade de checkpoints

`validarContinuidadeCheckpointReservaTexto` recebe arquivos JSON internos
anterior/posterior e verifica:
- identidade recuperavel do posterior, conteiner, controle e provas existentes;
- fingerprints anteriores da raiz e locacao, alem dos posteriores ja conferidos;
- revisao predecessora, listas exatas de movimentos/auditoria e historico anterior;
- preservacao dos campos fora da operacao e dos metadados futuros da reserva;
- identidade exata dos mesmos itens e saldo anterior de cada movimento.

Somente o subconjunto de transicoes demonstraveis e aceito. Adicao/remocao de
itens, alteracoes nao cobertas ou ausencia do arquivo anterior exigem recuperacao.
Um token privado em WeakMap liga a prova a raiz posterior completa e locacao
exata. Copia superficial, objeto vazio, Symbol e Proxy nao falsificam a prova.
O token nao substitui autorizacao e nao afirma autenticidade criptografica dos
fingerprints FNV legados. Deve ser emitido pelo bootstrap com arquivos internos,
nao a partir de evidencias finais da interface.

Essa verificacao comprova UMA aresta entre arquivos arquivados; nao fabrica nem
declara conhecidos os predecessores anteriores ao checkpoint. Nao autoriza
importacao global ou ativacao. Sem arquivos suficientes, o resultado permanece
`OPERACAO_REQUER_RECUPERACAO`.

## Registro e bloqueio de integracao global

Permanecem quatro comandos de Transporte e oito financeiros, nos perfis de
ensaio anteriores. Reserva, liberacao, cancelamento e devolucao v2 continuam
ausentes no gateway; isso foi testado explicitamente.

`prepararCandidatoDevolucaoV2Texto` retorna candidato completo, mas tambem
`registroDisponivel:false` e `validacaoGlobalPendente:true`. Nao e confirmacao
de persistencia ou autorizacao de publicacao. Aceita origem v2 reconciliada ou
origem v1 com token de continuidade; falha fechada nos demais casos.

Bloqueios concretos restantes:
1. O perfil global atual recusa pecas, devolucoes, movimentos e locacoes com
   campos operacionais. Nao foi afrouxado, nem validado sobre uma raiz amputada.
2. O ledger reconstrui compromissos de estoque, mas ainda nao reconstrui todos
   os efeitos de reserva/cancelamento sobre a raiz comercial. Seus envelopes
   nao substituem os construtores completos ou a validacao desses efeitos.
3. Reserva e cancelamento ainda possuem construcao e efeitos globais/UI
   misturados no legado. Extrair somente seus totais nao prova equivalencia.
4. Bases historicas sem arquivos suficientes nao podem ser promovidas a um
   genesis vazio nem receber predecessores fabricados.

Caminho minimo: extrair os efeitos completos de reserva/liberacao/cancelamento
para construtores compartilhados, confrontar suas raizes completas com o legado,
compor o validador operacional causal com as provas financeiras e de Transporte
na raiz integral e testar toda transicao. Somente entao registrar cada comando
e permitir inicializacao de ensaios com esses estados. Nao ha impossibilidade
de usar IndexedDB; ha trabalho de integracao ainda nao implementado/comprovado.

## Equivalencia e testes executados

Testes e evidencias desta continuacao fora do Git:
`../_external-tests/indexeddb-operational-integration-20261030`.
Relatorios anteriores foram preservados; as regressoes gravaram novos arquivos.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Versionamento, checkpoints, campos futuros e registro fechado | 15 | 0 |
| IndexedDB nativo / Chromium / Playwright | 10 | 0 |
| Regressoes de identidade afetadas | 39 | 0 |
| Regressoes de ledger/candidato afetadas | 36 | 0 |
| Regressoes focais de Transporte e dominio | 16 | 0 |
| Regressoes nativas de Transporte/Financeiro | 21 | 0 |
| Total | 137 | 0 |

O candidato padrao v1 foi comparado integralmente ao construtor da base publicada
nos cinco formatos de ID. No comparativo v1/v2, diferem intencionalmente a
representacao versionada do snapshot e os fingerprints que a cobrem. Quantidades,
status, movimentos, referencias, historicos, auditorias e demais campos foram
comparados, nao somente os totais. Testado tambem o bloqueio de downgrade.

O ensaio nativo persistiu candidatos COMPLETOS de devolucao v2 em bancos
descartaveis: retorno parcial/total, dois escritores com mesma revisao (um
commit/um conflito), idempotencia depois de outra devolucao, rollback dos quatro
stores de dados, recuperacao apos resposta perdida e revogacao apos preparo.
Os cinco stores foram comparados nas falhas; console sem excecoes.

O descritor `ensaio.devolucao.v2` existe SOMENTE no harness externo, com perfil
sintetico sem Contas a Pagar/Receber ou Transporte. O replay da autoridade
existente confirma sua cadeia nativa. Isso NAO valida a composicao global com
financeiro nao vazio e NAO registra o comando no aplicativo.

Reserva, liberacao e cancelamento completos integrados continuam nao executados
como novos comandos. Seus ensaios de ledger e regressao nao sao contabilizados
como equivalencia integral dos executores. Sem alteracao de interface, nao houve
nova validacao visual de abas.

Verificacoes: node --check dos JavaScripts alterados, git diff --check e SHA-256
dos conjuntos gerados. As 187 declaracoes financeiras continuam inalteradas:
`1e9a1932f5b081dc11736f793f23942d37c7785d806184338160e71c8d0d01ae`.

Conjuntos atualizados pelo extrator AST desta continuacao:
- Retorno, 32 declaracoes: `0426a711200efbaa38cd008df529c24e0baa3fa3693154a7fbf98d78d42ff12e`.
- Identidade/historico, 19 declaracoes: `aebb5e7615abff2a1ecb1034610370d454a5977447ea830fdf809c63c032aeb4`.

## Arquivos e riscos

Alterados nesta continuacao:
- assets/js/core/transaction-services.js
- assets/js/core/operational-stock-identity.mjs
- assets/js/core/operational-return-planner.mjs
- assets/js/core/operational-stock-history.generated.mjs
- assets/js/core/operational-return.generated.mjs
- index.html: somente cache Transaction Services 2.62 para 2.63
- docs/INDEXEDDB_LOTE3_LEDGER_CAUSAL.md: adendo de continuidade
- Este documento novo.

Os modulos ESM continuam fora do carregamento das abas. Nenhum escritor legado
foi desbloqueado. A unica mudanca no caminho v1 e a protecao contra downgrade
e a preservacao do historico, sem alteracao de calculos monetarios.

Nao foi comprovado novo P0/P1 no escopo ensaiado. O P1 legado de identidade nao
e declarado eliminado de todos os consumidores antigos. Nao publicar/ativar
comandos enquanto os bloqueios de integracao persistirem. P2 potencial: aumento
do volume de historico e custo de replay devem ser medidos antes da ativacao;
nao houve falha de quota ou desempenho comprovada nestes testes.

Git: main, HEAD e origin/main na base acima; 13 arquivos rastreados modificados
acumulados, alem dos modulos/documentos nao rastreados preservados. Diff rastreado
acumulado: 2030 insercoes e 1134 exclusoes. Nenhum git add, commit, push, reset,
ativacao, publicacao ou migracao real. Desktop, POCs, dq, patches, 7A e evidencias
anteriores foram preservados.

## Correcao focal de disponibilidade apos devolucao

Ver `INDEXEDDB_LOTE3_RECALCULO_DEVOLUCAO.md`. O candidato v2 agora usa o mesmo
recalculo puro do Estoque antes das provas: 1/4 no retorno parcial, 0/5 no total.
Foram aprovados 156 testes focais e regressoes afetadas. Caches 12.14/2.64/2.10.
A composicao global continua pendente e nenhum comando novo foi registrado.

## Integracao do ledger com a raiz completa - 2026-11-03

Esta continuacao substitui a pendencia acima SOMENTE no perfil de ensaio
com origem operacional comprovada. Nao ativa IndexedDB nas abas.

### Contratos implementados

- `criarLedgerEstoqueV2Texto(snapshotTexto, origemTexto)` aceita uma origem
  explicita `{ anteriorTexto, locacaoReferencia }`. Os dois arquivos originais
  permanecem no envelope. Sao verificadas a aresta arquivada, as provas de
  recuperacao, o conteiner, movimentos, assinaturas, ator, data e IDs tipados.
- O checkpoint v1 continua v1 na origem. A primeira devolucao usa a capacidade
  privada de continuidade; o construtor compartilhado preserva o snapshot
  original em `snapshotLegadoPreservado` e constroi o snapshot v2 internamente.
- Reserva v2 preexistente exige tambem prova historica do ajuste e seu estado
  anterior arquivado. Um snapshot v2 meramente coerente com as quantidades NAO
  e suficiente para inicializar esta origem.
- Neste perfil, a ancora cobre uma locacao com itens. Outras reservas, retornos
  anteriores nao reconstituidos e predecessores ausentes continuam bloqueados.
  Nenhum movimento de reserva e inventado para simular um genesis vazio.
- Os eventos de devolucao sao reproduzidos pelo mesmo preparador/construtor
  compartilhado do legado. Cada raiz completa anterior/posterior e confrontada
  canonicamente, incluindo campos futuros, movimentos reais, historicos,
  auditoria, assinaturas, operacao, responsavel, datas e conteiner tipado.
- `reconciliarLedgerEstoqueV2Texto(ledgerTexto, snapshotTexto)` exige identidade
  integral com a raiz produzida. `diagnostico.real` na raiz e
  `diagnostico.outro` no ledger sao recusados mesmo com quantidades iguais.
- `reconstruirLedgerDevolucoesTexto` deriva DTOs somente dos registros da raiz,
  reproduz os candidatos completos e exige o prefixo historico da origem.
  Isto nao torna esses registros prova isolada: qualquer divergencia com o
  estado integral reproduzido e rejeitada.
- `provarRaizLedgerEstoqueTexto` emite uma capacidade WeakMap privada, vinculada
  ao texto integral, apos replay, materializacao, saldos fisicos e capacidade.
  O gate financeiro so admite os campos operacionais mediante essa capacidade;
  todas as validacoes financeiras anteriores permanecem obrigatorias.
- A composicao verifica a origem e CADA predecessor/posterior com Financeiro
  e Transporte. Uma devolucao nao pode sanear silenciosamente cache incorreto
  de uma origem. O arquivo original incoerente permanece preservado/bloqueado.

### Registro inativo

`criarGatewayDevolucaoDeEnsaio` no modulo operacional existente registra somente
`estoque.devolver.v2`, usando o gateway/autoridade IndexedDB nativos. Aceita apenas
namespace sintetico e identidade `ensaio-operacional:`. A origem e arquivo de
bootstrap, nao DTO da interface. Nao aceita saldos ou snapshots finais no comando.

O gateway ja existente com quatro comandos de Transporte e oito financeiros foi
preservado. Nao se declara intercalacao arbitraria de todos os dominios no mesmo
ensaio: importacao de Transporte historico sem seu journal nativo continua
bloqueada, assim como propostas, encargos e outros dominios ainda nao integrados.
Mantem-se a exigencia financeira de uma Conta a Receber autoritativa por locacao;
isto NAO e liberacao da importacao de bases completas.

O novo comando confirma apenas apos `transaction.oncomplete`, nao publica estado
na aplicacao e nao utiliza localStorage. Controle de revisao, recibos, replay do
journal, rollback e recuperacao reutilizam a autoridade existente. Historico
comprovado sem recibo retorna `OPERACAO_HISTORICA_RECONHECIDA`, sem escrita.
O cache privado por texto integral/origem/data fixas evita repeticao do mesmo
validador puro pelos sete dominios; permissoes nao sao cacheadas.

### Evidencias e limites

Testes externos: `../_external-tests/indexeddb-ledger-root-20261103/`.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Origem/replay/proveniencia/composicao novos | 31 | 0 |
| Gateway registrado, duas abas e IndexedDB real | 17 | 0 |
| Identidade afetada | 39 | 0 |
| Ledger e construtor legados afetados | 36 | 0 |
| Transporte e dominio | 16 | 0 |
| Equivalencia com construtor e recalculo legado real | 32 | 0 |
| Transporte/Financeiro no IndexedDB real | 21 | 0 |
| Total, sem somar reexecucoes intermediarias | 192 | 0 |

Os ensaios nativos comprovam commit/conflito em duas abas, retorno parcial e
integral sucessivo, idempotencia antiga, recuperacao por recibo, reconhecimento
historico sem recibo, abortos nos quatro stores com comparacao dos cinco,
permissao revogada, falha de abertura e adulteracao convergente. Persistencia nao
foi mockada: as falhas sao injetadas nas operacoes do IndexedDB real para testar
rollback. A equivalencia compara o estado inteiro, nao somente totais.

Nenhum novo P0/P1 foi comprovado no perfil testado. Limites: provas FNV sao
consistencia, nao autenticacao contra administrador; a autenticacao e sintetica
de ensaio; custo de replay para bases grandes ainda nao validado; nenhum teste
de importacao de clientes reais foi autorizado. Reserva/liberacao/cancelamento
completos continuam indisponiveis. O Lote 3 inteiro ainda nao esta concluido.

Alterados nesta continuacao: `operational-stock-ledger.mjs`,
`operational-stock-identity.mjs`, `operational-return-planner.mjs`,
`financial-command-registry.mjs`, `operational-transactions.mjs` e este documento.
Nao foram alterados os scripts carregados no index; caches preservados:
Domain Services 12.14, Transaction Services 2.64 e Estoque 2.10.
Artefatos gerados financeiros/operacionais permanecem verificaveis contra as
declaracoes originais. Nenhum git add, commit, push, publicacao ou desbloqueio.

## Ajuste de itens e cancelamento - continuacao de 2026-11-03

Entrega PARCIAL do pedido: dois comandos novos completos no perfil comprovado,
nenhuma ativacao das abas e nenhuma liberacao independente implementada.

### Operacoes registradas

- `locacao.ajustar_itens.v2`: lista completa de itens pretendidos, com itemId,
  pecaReferencia e quantidade. Reutiliza o planejador original de ajustes numa
  projecao privada bijetiva; os aliases codificam tipo/valor e nunca sao gravados.
  Reutiliza o construtor original, com versao 2 explicita para deltas/chaves,
  snapshot tipado e recalculo ANTES das provas e da validacao global.
- O ajuste reduz, remove ou inclui itens; nao registra devolucao ou estorno.
  Os campos existentes dos itens sao preservados. Novos itens operacionais sao
  vinculados ao catalogo autoritativo; nao ha repactuacao automatica de precos,
  contratos financeiros ou Contas a Receber. Valores financeiros existentes
  ficam identicos, conforme o fluxo operacional legado.
- Quantidades de itens proprios podem mudar. Itens mistos/terceirizados
  inalterados sao preservados; alterar sua composicao exige contrato explicito
  ainda indisponivel, em vez de inferir quem fornece as novas quantidades.
- `locacao.cancelar.v2`: preserva os efeitos reais do cancelamento legado:
  status/statusFluxo cancelados, historico acrescido, auditoria e recalculo
  global. Nao cria devolucao, pagamento, recebimento ou estorno; nao apaga a
  reserva historica. A regra de transicao foi extraida de domain-services e
  compartilhada com o atualizador legado, com 112 transicoes comparadas.
- O cancelamento v2 acrescenta opId/assinatura/comando tipado, registra o ator
  do bootstrap confiavel no historico (em vez do fallback vazio legado) e usa
  ISO na data da auditoria (em vez de texto dependente do fuso/localidade).
  Estas sao diferencas de protocolo declaradas, nao equivalencia byte a byte
  com os metadados antigos. Todos os demais campos foram comparados.
- Factories individuais preservam seus contratos. `criarGatewayLocacoesDeEnsaio`
  registra ajuste, devolucao e cancelamento no MESMO gateway/journal nativo,
  permitindo replay e idempotencia entre os tres comandos. Nao cria outro motor
  de persistencia nem altera a autoridade IndexedDB.

### Integridade e compatibilidade

O ledger reproduz cada candidato inteiro, verifica conteiner, assinatura,
comando, ator, data, historico e auditoria. A ordem dos ajustes/devolucoes segue
o append real; o cancelamento e terminal neste perfil e sua auditoria segue o
unshift legado. Nao se resolve causalidade por ordenar timestamps empatados.
As validacoes operacionais, financeiras e de Transporte passam antes/depois e
em cada predecessor. Tombstones iniciais sem cadeia continuam bloqueados;
tombstones construidos pelo ajuste so sao aceitos com replay comprovado.

Checkpoint v1 pode ser ajustado com a capacidade privada de continuidade:
os arquivos anteriores permanecem na origem e o snapshot v1 completo fica em
snapshotLegadoPreservado. Nao ha conversao silenciosa de dados reais.
O perfil global ainda exige contas/vinculos financeiros suportados, origem
arquivada comprovada e nao autoriza importacao arbitraria de bases completas.
IDs cujo alias integral exceda o limite do planejador v1 sao recusados, sem hash
substitutivo nem comparacao textual aproximada.

### Testes desta continuacao

Evidencias externas em `../_external-tests/indexeddb-operational-adjustment-20261103/`.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Ajuste/cancelamento, equivalencia e adversariais novos | 29 | 0 |
| Novos gateways no IndexedDB real, duas abas e journal misto | 22 | 0 |
| Origem/reconciliacao/devolucao afetadas | 31 | 0 |
| Gateway de devolucao nativo preservado | 17 | 0 |
| Quatro comandos Transporte, nativos | 21 | 0 |
| Oito comandos financeiros: paridade, historico e concorrencia | 19 | 0 |
| Total sem somar reexecucoes intermediarias | 139 | 0 |

Os testes incluem 2->1, remocao, inclusao suficiente/insuficiente, cinco formas
de ID, ajuste/devolucao/cancelamento no mesmo banco, recibos, historia antiga,
conflitos, permissoes revogadas, abortos dos quatro stores com comparacao dos
cinco, resposta perdida e adulteracao convergente. O servico IndexedDB nao e
mockado. Falhas sao injetadas para demonstrar rollback em transacoes reais.
As comparacoes de estado inteiro declaram somente as adaptacoes de protocolo
v2 (IDs/chaves/snapshot/assinaturas/provas/ator/ISO); os demais dados, incluindo
valores financeiros, sao comparados integralmente. O legado que colide 1 e "1"
nao e declarado equivalente nesse caso: a projecao tipada corrige essa limitacao
e e testada separadamente, sem retirar suas validacoes.

### Pendencia especifica: reserva inicial

`estoque.reservar.v2` NAO foi implementado/registrado. Nao houve ensaio de duas
abas reservando estoque inicial nesta entrega. `reservarEstoqueLocacao` ainda
mistura resolucao textual, disponibilidade, registro global de movimentos,
snapshot v1, historico e recalculo global. Sua construcao pura completa e a
origem integral sem reserva ainda precisam ser integradas ao replay. O genesis
atual do ledger de quantidades, isoladamente, nao comprova uma raiz completa.
Nao usar o ajuste com uma locacao/snapshot anterior artificialmente vazios para
simular essa reserva; isso inventaria um predecessor. A pendencia e desta
operacao concreta, nao a recuperacao automatica de todo historico legado.

O total registrado na infraestrutura inativa passa a 15 tipos (8 financeiros,
4 Transporte, devolucao, ajuste e cancelamento), em perfis de ensaio fechados.
Isto nao afirma intercalacao arbitraria de Financeiro/Transporte/operacional em
qualquer base. Nenhum novo P0/P1 foi comprovado no perfil ensaiado. Permanecem
as limitacoes de autenticacao local, importacao geral e desempenho em bases
grandes. O Lote 3 ainda NAO esta concluido; nao iniciar Lote 4 automaticamente.

### Arquivos e caches

Alterados: domain-services.js, transaction-services.js, index.html,
operational-return-planner.mjs, operational-stock-ledger.mjs,
financial-command-registry.mjs, operational-transactions.mjs,
operational-context.generated.mjs, operational-stock-history.generated.mjs e
este documento. Novo: operational-adjustment.generated.mjs (35 declaracoes
extraidas da mesma fonte). Contexto tem 55 declaracoes; historico, 19.
O artefato financeiro de 187 declaracoes permaneceu inalterado/verificado.

Caches: Domain Services 12.15, Transaction Services 2.65 e Estoque 2.10.
Nenhuma aba nova, novo escritor publicado, integracao Desktop, acesso a dados
reais, stage, commit, push ou publicacao. Orcamentos, reservas legadas e 7A
permanecem bloqueados. dq, os nove patches e evidencias anteriores preservados.

## Reserva inicial e fechamento do ciclo principal - 2026-11-03

`estoque.reservar.v2` foi registrado SOMENTE no gateway de ensaio inativo.
`criarGatewayReservaInicialDeEnsaio` expoe o comando isolado;
`criarGatewayLocacoesDeEnsaio` expoe reserva, ajuste, devolucao e cancelamento no
mesmo journal. A infraestrutura passa a ter 16 tipos registrados (8 financeiros,
4 Transporte e 4 operacionais), sem ativacao nas abas ou migracao real.

### Regra compartilhada e candidato

O agrupamento de itens, quantidades, periodo e consultas foi extraido de
`reservarEstoqueLocacao` para `planejarReservaInicialEstoqueLocacao` na MESMA
fonte domain-services.js. O escritor legado usa esse planejador em modo v1;
o preparador novo usa o modo tipado e a consulta autoritativa ja existente.
As funcoes de construcao de historico e normalizacao de movimento tambem foram
separadas dos defaults de relogio/localStorage. O caminho novo nao consulta
relogio corrente, nao chama escritores legados nem simula persistencia.

`construirCandidatoReservaInicialInterno`, extraido por AST da mesma fonte de
Transaction Services, recebe somente o plano interno reconstruido. Preserva a
ordem unshift dos movimentos legados e os demais campos; calcula chaves v2
codificando operacao, tipo/valor da locacao, item e tipo/valor da peca. Nao usa
igualdade textual como identidade. O uso de String no rotulo visual #... nao
participa da resolucao ou da chave.

Snapshot v2, proveniencia, assinatura, historico e auditoria sao internos. O
recalculo compartilhado ocorre antes da validacao/commit. Nao ha truncamento de
historico ou movimentos no novo candidato. O DTO contem somente
`{ tipo: 'reserva_inicial', locacaoReferencia }`; disponibilidade, quantidades,
snapshots, evidencias e saldos enviados pelo formulario sao recusados.

### Origem e causalidade

`criarLedgerEstoqueV2Texto(snapshotTexto, '{"tipo":"sem_reserva_v2"}')`
declara uma origem explicitamente nao reservada. Nao fabrica uma locacao vazia
nem um primeiro evento anterior. Exige status nao_reservado, ausencia de
snapshots/movimentos/retornos/controle e listas historicas vazias e bem tipadas,
saldo reservado zero e ausencia de auditoria operacional contraditoria.
Financeiro, identidades, materializacao e Transporte continuam obrigatorios na
composicao global antes/depois e em todos os predecessores. A ausencia de estado
financeiro valido nao e compensada por esta origem.

No novo perfil a auditoria recebe `cadeiaOperacionalV2: { sequencia, predecessor }`,
produzida pelo replay dentro da autoridade. A marca e anexada ANTES das provas de
recuperacao de ajustes/devolucoes. Isto permite reconstituir intercalacoes entre
locacoes apesar do unshift do cancelamento, sem ordenar por timestamps nem
inferir causalidade dos totais. O perfil anterior de checkpoints permanece
compativel e sem reescrita retroativa. Toda raiz reconstruida continua sendo
comparada integralmente com os registros reais e com o journal nativo.

### Testes e limites da equivalencia

Evidencias: `../_external-tests/indexeddb-initial-reservation-20261103/`.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Reserva, origem, equivalencia, identidade e adversariais novos | 32 | 0 |
| Reserva/ciclo completo em IndexedDB real, duas abas | 19 | 0 |
| Ajuste/cancelamento: construtores e regras afetadas | 29 | 0 |
| Ajuste/cancelamento: gateways nativos | 22 | 0 |
| Devolucao: gateway nativo preservado | 17 | 0 |
| Quatro comandos Transporte nativos | 21 | 0 |
| Oito comandos financeiros: paridade e historico focais | 19 | 0 |
| Total sem somar reexecucoes intermediarias | 159 | 0 |

A comparacao usa o fluxo legado REAL, com recalculo e relogio fixo apenas no
harness. Confere o estado inteiro e a ordem dos registros; declara as diferencas
v2 de IDs/chaves/snapshot/assinatura/proveniencia/auditoria. O comportamento do
escritor legado refatorado tambem foi comparado ao anterior, inclusive erros
simultaneos de estoque insuficiente e movimentos parciais. Coexistencia de IDs
que o v1 colidia e testada como correcao tipada, nao como igualdade com o erro.

No IndexedDB real, duas abas disputaram a MESMA primeira reserva, de duas
unidades com capacidade tres: um commit, um conflito e uma unica movimentacao.
Cinco locacoes/pecas com 1, "1", "001", UUID e hifen foram confirmadas no mesmo
banco, com contas AR geradas pelo executor autoritativo original em fixture
sintetica. Houve abortos nos quatro stores com comparacao dos cinco, recuperacao
de resposta perdida, permissao revogada antes e depois do commit, reconhecimento
historico sem recibo, adulteracao convergente e o ciclo completo no mesmo journal.

Distincao importante: o legado ja inclui contratos nao reservados na PREVISAO
de disponibilidade. Duas locacoes DISTINTAS, sobrepostas e acima da capacidade
sao ambas recusadas antes da reserva fisica. Nao se retirou esse compromisso
previsto para fabricar um vencedor. Esse caso conservador tambem foi testado,
com zero escrita. Locacoes distintas com periodos nao sobrepostos e cancelamento
intercalado preservam a ordem causal e a regra existente.

O escopo principal reserva -> ajuste -> devolucao/cancelamento esta concluido
para os perfis sinteticos comprovados. Isso NAO conclui importacao geral,
conversoes/propostas ou ativacao de autoridade nas abas. Composicao mista e
terceirizada, historicos ambiguos e perfis nao migrados continuam bloqueados.
Mantem-se a necessidade de auditoria independente antes de ativar/publicar;
nao iniciar Lotes 4-7 automaticamente. Nao houve novo P0/P1 comprovado. Replay
de bases grandes e autenticacao comercial permanecem limitacoes nao resolvidas;
o ator de ensaio e callback confiavel de bootstrap, nao identidade comercial.

### Arquivos e caches desta entrega

Alterados: domain-services.js, transaction-services.js,
operational-adjustment.generated.mjs (36 declaracoes),
operational-context.generated.mjs (60 declaracoes), operational-return-planner.mjs,
operational-stock-ledger.mjs, operational-transactions.mjs, index.html e este
documento. Nenhum novo modulo de arquitetura foi criado. Testes auxiliares ficam
fora do Git. O artefato financeiro de 187 declaracoes permaneceu identico e
verificado por SHA-256.

Caches: Domain Services 12.16, Transaction Services 2.66, Estoque 2.10 preservado.
Sem ativacao, desbloqueio legado, dados reais, alteracao Desktop, AgentGuard,
MTZ Intelligence, stage, commit, push ou publicacao. Todas as alteracoes locais,
dq, os nove patches e evidencias anteriores foram preservados.
