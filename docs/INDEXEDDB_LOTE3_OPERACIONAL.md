# Lote 3 operacional: entrega parcial e inativa

Data: 2026-10-30. Base HEAD/main/origin/main:
`8688d827fb338a0c7582a2cbe37ea12c464cc8cb`.

## Decisao

Lote 3 NAO concluido. Somente quatro comandos de Transporte manual estao
disponiveis no gateway de ensaios sinteticos. Nenhuma aba utiliza essa fronteira.
Orcamentos, novas reservas pelo atalho legado e aprovacoes 7A continuam bloqueados.
Nao liberar o Lote 4 ou importacao de bases reais a partir desta entrega.

## Escritores e dependencias

| Arquivo / funcao | Escrita e efeitos | Situacao nesta entrega |
| --- | --- | --- |
| modules/locacoes.js: finalizarLocacao / concluirCriacao | Cria locacao, inicializa financeiro, itens, reserva e historico; altera memoria e salva raiz | Pendente: clientes, validacao operacional e reserva tipada |
| modules/locacoes.js: cancelarLocacao | Status, historico, liberacao operacional e salvamento legado | Pendente: cadeia administrativa e estoque |
| modules/locacoes.js: executarAlteracoesSessaoEdicaoLocacao | Ajuste de itens, periodo, reservas, deltas e evidencias pelo executor de ajuste | Pendente: extracao de preparador/construtor e paridade integral |
| modules/locacoes.js: reservarEstoqueDaLocacao | Atalho de reserva; novas reservas ja bloqueadas | Bloqueio mantido |
| core/domain-services.js: reservarEstoqueLocacao / registrarMovimentacaoEstoque / atualizarSnapshotReservaLocacao | Reserva, movimentos, disponibilidade e snapshot operacional | Pendente: contrato tipado versionado de ponta a ponta |
| modules/estoque.js: recalcularDisponibilidade / obterOuCriarTipoGeral | Modifica caches de pecas e pode criar tipo Geral implicitamente | Escritores reais; nao tratar como leitores nem disponibilizar no gateway |
| modules/estoque-destinacao.js e executor de alteracao de peca | Cadastro, edicao, duplicacao, inativacao e exclusao de pecas | Pendente: dependencias de tipos, movimentos e reservas |
| modules/estoque.js: salvarModeloChecklist / excluirModeloChecklist / salvarModeloChecklistForm | Modelos persistidos e referencias | Pendente; nao migrado por alterar somente botoes principais |
| modules/importacao.js: importacao de estoque | Pecas, tipos e movimentos, com salvamento de raiz | Pendente: importacao validada e autoridade unica |
| modules/devolucoes.js: confirmarDevolucao e executor correspondente | Retornos, contadores, avarias, movimentos, status, reservas e auditoria | Pendente: snapshots de reserva tipados e construtor compartilhado |
| modules/checklist.js: montagem, preenchimento, conferencia, cabecalho e etapas | Modifica checklist, historicos e raiz; conclusao/reabertura passam por executores | Pendente: incluir todos os atalhos na migracao |
| modules/transporte.js: salvarTransporte / duplicarTransporte / excluirTransporte / alterarStatusTransporte | Quatro acoes pelo executor de Transporte; duplicar tambem grava, nao e mero rascunho | Construtor compartilhado extraido; quatro comandos disponiveis SOMENTE em ensaio |
| modules/transporte.js: criarTransporteDaLocacao | Acrescenta transporte e pode salvar independentemente | NAO migrado; depende da operacao autoritativa de locacao/conversao |
| modules/propostas.js: conversao e executor de conversao | Cliente, proposta, locacao, entrega/retirada, vinculos e auditoria | Pendente: validacao completa dos dominios proposta/cliente |
| modules/propostas.js: anexos, documentos, status, duplicacao, revisoes e exclusao | Escritores auxiliares da mesma raiz | Dependencia futura; nao migrados neste lote parcial |
| shared-actions, importacao, backup, restauracao, recuperacao e sincronizacao | Podem substituir colecoes ou a raiz; registrarLog tambem modifica auditoria | Corte de autoridade ainda nao realizado; manter inventario da Fase 2A |

Disponibilidade e montagem de snapshots sao leitores/construtores quando nao
atribuem ao estado. Atualizar snapshot, recalcular caches e criar Geral nao sao
leitores puros. Formularios e carrinhos nao representam commit por si mesmos.
Consultar tambem `INDEXEDDB_PHASE2A_PLAN.md` para os escritores da raiz inteira.

## Implementacao e fronteira de ensaio

- Extraido `construirCandidatoOperacaoTransporteInterno` do executor existente.
  O legado e o modulo ESM usam o mesmo corpo, sem duplicar regras financeiras.
- `operational-transport.generated.mjs`: 14 declaracoes exatas verificaveis.
- `operational-transactions.mjs`: comandos `transporte.criar.v1`,
  `transporte.editar.v1`, `transporte.excluir.v1`, `transporte.status.v1`.
- DTO restrito; referencias, custo estimado, historico e auditoria sao
  reconstruidos internamente. Campos futuros existentes sao preservados;
  campos futuros enviados pela interface nao viram autoridade.
- O gateway compoe os oito comandos monetarios existentes. A validacao
  financeira original continua fechada; uma nova porta de composicao aceita
  Transporte somente quando combinada com seu validador e replay do journal.
- Inicializacao de ensaio exige transporte vazio e ausencia de seu historico.
  Importar Transporte historico legado continua bloqueado: sua auditoria antiga
  nao contem prova causal completa para reconstruir todos os estados.
- Confirmacao somente apos conclusao nativa da transacao. Replay integral,
  recibos, revisao, permissao e rollback pertencem a autoridade existente.
- Nenhum executor legado completo e chamado dentro do IndexedDB. Nao ha
  publicacao, sincronizacao ou fallback para localStorage nos novos planejadores.
- Os quatro comandos preservam a ordenacao original de Transporte. A composicao
  financeira preserva a canonicalizacao original de seus candidatos, inclusive
  quando ha varios IDs tipados de Transporte.

O nome de banco, identidade e opcao de ensaio sao restritos. Nenhum modulo novo
esta carregado no index ou nas abas. Isso NAO impede escritores antigos, nao
fornece autenticacao comercial e nao constitui corte de autoridade.

## Bloqueio comprovado de Estoque

`criarSnapshotReservaLocacao` converte pecaId para texto e agrupa por esse valor.
Pecas de IDs numero 1 e texto "1" viram um unico item no snapshot v1. Movimentos,
disponibilidade e prova de devolucao tambem possuem comparacoes textuais.

P1 preexistente: a informacao tipada perdida impede registrar com seguranca
reserva e devolucao isoladamente sem versionar snapshots, movimentos e suas
evidencias em conjunto. Nao reconstruir identidade por nome ou inferencia.

`operational-stock-contracts.mjs` oferece SOMENTE consulta tipada isolada:
projeta referencias em copia privada, reutiliza as mesmas formulas legadas e
devolve IDs originais sem gravar. O caso 1/"1" passa a produzir dois itens nessa
projecao, mas nenhum snapshot v2 e persistido nem historico antigo e migrado.
Essa consulta nao e validacao integral do ledger nem comando de reserva.

`operational-stock-read.generated.mjs` contem 31 declaracoes puras exatas, com
colecoes fornecidas pelo contexto interno em vez de globais do aplicativo.

## Evidencias executadas

Testes externos, fora do Git: `../_external-tests/indexeddb-lote3-20261030`.

| Suite | Aprovados | Reprovados | Cobertura |
| --- | ---: | ---: | --- |
| Dominio e equivalencia | 16 | 0 | Quatro acoes de Transporte, cinco formatos de ID, estado completo legado/novo, campos futuros, consulta tipada e reproducao do defeito v1 |
| Chromium / Playwright / IndexedDB real | 21 | 0 | Concorrencia entre abas, quatro comandos, idempotencia, colisao, recibo, rollback, perda de resposta, permissao e coexistencia financeira |
| Regressoes financeiras afetadas | 96 | 0 | Oito comandos e provas financeiras apos extracao de descritores/composicao |
| Total | 133 | 0 | Apenas execucoes concluidas; cenarios indisponiveis nao incluidos como funcionalidades aprovadas |

Os testes de comandos ausentes confirmam RECUSA, nao implementacao. Nao foram
executados como operacoes novas: reserva concorrente de equipamento, liberacao
por cancelamento, devolucao parcial/integral e conversao. Permanecem pendentes.
Nenhuma validacao visual e necessaria nesta entrega sem alteracao de interface.

Verificacoes: node --check dos seis JavaScripts envolvidos, git diff --check,
verificacao SHA das declaracoes e ausencia de importacao dos modulos nas abas.
Os 187 corpos financeiros permanecem identicos ao artefato anterior:
`1e9a1932f5b081dc11736f793f23942d37c7785d806184338160e71c8d0d01ae`.

SHA-256 dos novos conjuntos gerados:
- Transporte: `6fd1137f347c66bb3fca00a812f8a509ca10120031071ae3ec55a314a7bb4a4a`.
- Consulta estoque: `16acd4135c3f4cf7c94e1bfae44992ff0b1e1456ce04099bf52ee35086f0b9e1`.

## Arquivos e proxima dependencia

Alterados neste trabalho: transaction-services.js, financial-command-registry.mjs
(ja nao rastreado), index.html. Criados: os quatro modulos operational-* acima e
este documento. Cache Transaction Services: 2.62. Nenhum outro cache alterado.

Proxima continuacao dentro do Lote 3: contrato versionado de identidade tipada
para reservas/movimentos/retornos, preparadores e construtores compartilhados,
validacao causal e paridade integral; depois criacao/cancelamento e conversao
com validadores completos de clientes/propostas. Ate la, esses comandos ficam
indisponiveis. Nao iniciar Lote 4 automaticamente.

Nao foi comprovado novo P0/P1 nos quatro comandos de Transporte ensaiados.
Persistem o P1 legado de Estoque e as dependencias de integridade/importacao;
os ensaios nao demonstram prontidao para ativacao ou publicacao.
Nenhum dado real, projeto Desktop, dq ou patch de auditoria foi acessado.
Nao houve git add, commit, push ou publicacao.

## Continuacao focal de identidade de Estoque

Ver `INDEXEDDB_LOTE3_IDENTIDADE_ESTOQUE.md`: contratos v2 inativos, classificacao
historica conservadora e 90 verificacoes focais/regressoes aprovadas. Nenhum
comando operacional adicional foi registrado. O status parcial deste documento
permanece; a consulta tipada anterior nao substitui a prova causal de movimentos.

## Continuacao do ledger causal

Ver `INDEXEDDB_LOTE3_LEDGER_CAUSAL.md`: replay de cadeias v2 novas, extracao do
construtor/contexto legado de devolucao e 87 verificacoes focais aprovadas.
O construtor permanece preso a snapshot v1 e o validador global ainda recusa
dominios operacionais. Nenhum comando adicional registrado; Lote 3 nao concluido.
