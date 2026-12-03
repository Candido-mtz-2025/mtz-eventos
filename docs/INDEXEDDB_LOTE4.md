# Lote 4 inativo: inventario e dependencia de composicao

Atualizacao: a dependencia causal descrita abaixo foi resolvida para o perfil
minimo de ensaio em [INDEXEDDB_INTERDOMAIN_JOURNAL.md](INDEXEDDB_INTERDOMAIN_JOURNAL.md).
Este inventario e o contraexemplo original foram preservados. O Lote 4 completo
continua pendente; somente cadastro de cliente foi acrescentado ao novo perfil.

Data: 2026-11-03. Base: 8688d827fb338a0c7582a2cbe37ea12c464cc8cb.

## Resultado desta execucao

Lote 4 NAO concluido. Nenhum comando novo registrado. Nenhum planejador
comercial alternativo foi criado. Os 16 comandos anteriores e os bloqueios de
Orcamentos, reservas e 7A permanecem sem alteracao. IndexedDB continua inativo
nas abas. Nao houve importacao de dados reais.

A execucao foi interrompida pelo criterio de bloqueio estrutural autorizado:
o reconciliador operacional valida a raiz INTEIRA por replay de quatro tipos
operacionais. Ele nao consegue comprovar uma alteracao independente e legitima
de Clientes, Tipos ou Propostas intercalada nessa mesma raiz. Isso nao demonstra
perda de dados nem defeito nos perfis fechados aprovados do Lote 3; demonstra que
esses perfis ainda nao compoem o Lote 4.

## Menor contraexemplo executado

1. Criar reserva com o construtor v2 compartilhado, usando somente fixture
   sintetica. A raiz completa passa na validacao global atual.
2. Executar o proprio `salvarLocador` de modules/clientes.js em VM isolada, com
   formulario ficticio. Os efeitos UI/armazenamento dessa referencia legada sao
   dublados SOMENTE no teste, nunca no aplicativo ou em uma transacao IndexedDB.
3. Comparar todas as propriedades da raiz. Somente `locadores` muda, com um
   novo cliente; financeiro, equipamentos, movimentos, historicos e transporte
   ficam identicos. Nenhum vinculo existente fica orfao.
4. Reconciliar esse candidato contra a origem operacional confirmada:
   `OPERACAO_REQUER_RECUPERACAO`, motivo `LEDGER_RAIZ_ORIGEM_DIVERGENTE`.
5. Em um comando diagnostico privado do ensaio, deixar a autoridade IndexedDB
   real validar o mesmo candidato. Resultado: `CANDIDATO_INVALIDO`, zero chamadas
   add/put, cinco stores inalterados, sem nova revisao ou publicacao.

Controle: adicionar o mesmo cliente a uma raiz financeira suportada SEM o
perfil operacional continua passando no gate financeiro. Logo a recusa acima
nao e atribuida incorretamente a uma inconsistencia monetaria do cliente.

Pontos concretos:

- core/operational-stock-ledger.mjs:25-30: despacho de quatro construtores;
  82-104: replay compara os estados COMPLETOS de cada evento;
  137-195: reconstrucao procura apenas reserva/ajuste/devolucao/cancelamento e
  exige igualdade com a raiz solicitada, incluindo seus outros dominios.
- core/operational-transactions.mjs:114-130: exige essa reconstrucao e a
  composicao financeira/transporte para cada predecessor e sucessor.
- core/financial-command-registry.mjs:35-43: perfil fechado recusa propostas e
  tipos nao vazios. Nao foi removido esse gate. Os ensaios desses dois ramos
  caracterizam o gate, NAO certificam integridade de uma proposta ou um tipo.

Nao e solucao remover campos da comparacao, trocar a ancora por uma raiz nova,
recalcular assinaturas sobre historicos antigos, emitir uma capacidade baseada
somente em um booleano, ou testar cada dominio numa raiz artificial separada e
declarar composicao global concluida.

## Inventario focal dos escritores

Numeros referem-se a esta arvore local. Linhas agrupadas nao sao uma contagem
de chamadas; diferenciar construcao de formulario e escrita persistente.

| Arquivo e funcao | Efeito real | Comando/contrato futuro e dependencias |
| --- | --- | --- |
| modules/clientes.js:171 salvarLocador | push em locadores; salvarLocal/render/sync; limpa formulario | cliente.cadastrar: deduplicacao autoritativa, identidade tipada e commit antes da UI |
| modules/clientes.js:223 salvarEdicaoLocador | Object.assign no cliente e dados fiscais; salvar/render/sync; log posterior | cliente.editar: identidade unica, preservar futuros inclusive fiscais e registrar log no mesmo candidato |
| modules/shared-actions.js:2 removerItem, ramo locadores | remove registro da colecao e registra log antes de salvar | cliente.excluir: recusar vinculos em propostas, locacoes, contas, conversoes e evidencias; nao inferir por nome |
| modules/tipos.js:10 salvarTipo | push em tipos; nome normalizado unico; salvar/render/sync | tipo.cadastrar: nome normalizado sem colisao e ID exato |
| modules/tipos.js:58 salvarEdicaoTipo | altera nome/desc in-place; salvar/render/sync | tipo.editar: preservar campos futuros e identidade, recusar ambiguidades |
| modules/shared-actions.js:2 removerItem, ramo tipos | procura com igualdade frouxa, remove com igualdade estrita e grava raiz | tipo.excluir: NAO reutilizar coercao; validar dependencias do catalogo/pecas e demais referencias antes de remover |
| modules/estoque.js:18 obterOuCriarTipoGeral | cria Geral implicitamente na memoria | criacao explicita dentro do comando de estoque/importacao; leitura nao pode criar tipo |
| render/cadastros.js:218 updateSelects, push em :270 | renderizacao pode criar Geral na memoria | tornar caminho de leitura apos corte; nao basta migrar salvarTipo |
| modules/importacao.js:122 garantirCategoriaGeral / :132 definirOuCriarCategoria | cria tipos/Geral durante processamento; pode normalizar array | comando de importacao atomica; sem associacao ambigua por nome; permanece fora do registro |
| modules/importacao.js:212 finalizarImportacao | persiste tipos junto com pecas e movimentos importados | depende do contrato completo de importacao; nao liberar isoladamente |
| modules/propostas.js:6134 coletarDadosFormulario / :6626 salvarProposta | coleta itens/custos/cliente; salvar permanece explicitamente bloqueado | proposta.salvar: separar DTO comercial e contexto autoritativo, reconstruir calculos/candidato; nao aceitar proposta pronta |
| modules/propostas.js:5683 normalizarProposta / :4882 calcularResumoProposta | normalizam/recalculam sem commit proprio; leem configuracao, usuario e relogio por auxiliares | extrair contexto explicito da raiz/ator/data sem duplicar formulas ou usar defaults da UI como autoridade |
| modules/propostas.js:2906 aplicarConfigOrcamentoProposta | modo padrao altera config e chama salvarLocal; modo atual e draft | configuracao de propostas separada de salvar documento; contexto autoritativo de padroes |
| modules/propostas.js:3749 salvarAnexoProposta | inclui/edita anexo; substitui proposta normalizada; grava raiz e atividade | proposta.vincular_anexo: URL validada, identidade exata, preservar futuro e evidencia anterior |
| modules/propostas.js:3822 removerAnexoProposta | confirmacao tardia remove vinculo e normaliza proposta; nao apaga arquivo externo | proposta.desvincular_anexo: revalidar revisao/permissao e ID exato apos confirmacao |
| modules/propostas.js:3871 registrarGeracaoPdfProposta | escreve atividade/auditoria e salva; PDF em si e efeito externo | proposta.registrar_documento: confirmar evidencia atomicamente; nao gerar outro salvamento completo por download |
| modules/propostas.js:6684 atualizarStatusProposta | status/datas/motivos/atividade; status convertida delega conversao | proposta.alterar_status: estados e validacoes atuais, nao falsificar aprovacao; convertida nao e atualizacao simples |
| modules/propostas.js:6785 duplicarProposta | nova identidade/codigo, status rascunho; remove anexos e vinculo de locacao | proposta.duplicar: reconstruir a partir da fonte autoritativa; IDs/codigos unicos e recibo |
| modules/propostas.js:6844 criarNovaRevisaoProposta | nova proposta, cadeia de revisoes e anexos referenciados com novos IDs | proposta.revisar: identidade tipada da origem, numeracao autoritativa e cadeia preservada |
| modules/propostas.js:6949 excluirProposta | remove proposta e grava atividade/raiz; confirmacao assincrona | proposta.excluir: nao permitir vinculos orfaos, inclusive conversao, locacao, centro e financeiro |
| modules/propostas.js:7004 planejarClienteDaProposta / :7278 executarConversaoPropostaLocacao / :7703 converterPropostaEmLocacaoFechada | preparam e chamam executor transacional de conversao | conversao bloqueada no novo gateway ate integrar todos os dominios e suas evidencias |
| core/transaction-services.js:13675 executarConversaoPropostaLocacaoTransacional | candidato pode incluir cliente em :13819, locacao/transportes e atualizar proposta em :13872; matriz de evidencias | extrair preparador/construtor completo, nunca executar orquestrador legado dentro do IndexedDB |
| modules/propostas.js:9981 inicializarPropostas | pode substituir memoria invalida por []; nao e commit proprio | bootstrap validado, sem apagar dominio para continuar carga |
| core/audit.js registrarLog / propostas.js:3501 registrarAtividadeProposta | mutam auditoria; registrarLog tem politica de truncamento | historico/auditoria no candidato; nao truncar provas para reproduzir limite de exibicao |
| core/storage.js:569 aplicarDadosSistema / :797 sincronizar(carregar) / :980 restaurarBackupEmergencia / :1033 tentarRecuperacaoAutomatica / :1125 carregarLocal | substituem ou hidratam a raiz e estas tres colecoes | fronteira de importacao/recuperacao futura; manter fora de qualquer autoridade nova ate corte verificavel |
| modules/backup-tools.js:119 restaurarBackup / core/state-adapter.js publicacao e recuperacao | restauracao/publicacao pode substituir as colecoes junto com toda a raiz | bloquear escritores legados no corte, nunca aceitar raiz remota como nova revisao arbitraria |
| core/storage.js:392 persistirSnapshotLocalConfirmavel / :1075 salvarLocal | bordas de gravacao da raiz inteira | nao sao novos comandos de dominio; devem deixar de gravar apos o futuro corte |

`alterarStatusPropostaRapido`, `alterarStatusPropostaAtual`,
`duplicarPropostaAtual`, `criarNovaRevisaoPropostaAtual` e `excluirPropostaAtual`
sao atalhos dos escritores listados, nao autoridades adicionais.
Adicionar/remover/duplicar linhas do formulario, busca, filtros e preview de PDF
sao draft/leitura, exceto quando disparam os escritores de atividade acima.
Preferencia `CHAVE_FILTRO_PROPOSTAS` em localStorage nao e proposta persistida.
Nomes locais como `const propostas = [...]` usados em resolucao de vinculos
nao foram confundidos com escrita na colecao global.

## Dependencia minima para retomar

1. Reutilizar o journal transacional existente como sequencia verificavel de
   comandos de dominios diferentes. A validacao deve receber/reconstituir o
   contexto autoritativo verificado, nao um snapshot/flag fornecido pela UI.
2. Distinguir a integridade do ledger operacional da autorizacao de uma mudanca
   externa a ele, mantendo a prova de cada raiz original anterior/posterior e
   seus fingerprints. Nao reaplicar o catalogo atual aos eventos antigos.
3. Demonstrar antes do registro: reserva -> cadastrar/editar cliente -> ajuste
   ou devolucao; remover/forjar a evidencia intermediaria deve falhar. Repeticao
   e recuperacao precisam validar a cadeia inteira sem reancorar o passado.
4. So entao adicionar validacao de Tipos e Propostas ao perfil fechado: validar
   referencias de clientes/tipos, anexos, revisoes e vinculos autoritativos,
   recomputar as formulas existentes com contexto explicito e recusar orfaos.
5. Registrar salvar proposta completo primeiro; em seguida seus escritores
   auxiliares e Clientes/Tipos. Nenhum desses passos foi iniciado por esta
   documentacao. A integracao continua pertencendo ao Lote 4 inativo, nao aos
   Lotes 5-7 nem a uma nova POC.

Pontos a alterar mediante retomada explicita: contrato de validacao no gateway/
autoridade, composicao operacional em operational-transactions/stock-ledger,
perfil financeiro condicionado a novas validacoes comprovadas e nucleo puro de
Propostas. A direcao de dependencia deve continuar autoridade -> callbacks,
sem importar modulos de UI/DOM ou chamar executores legados dentro da transacao.

## Testes e limites do resultado

Diretorio externo novo: `_external-tests/indexeddb-lote4-boundary-20261103`.

- proof.cjs: 8 verificacoes aprovadas, 0 reprovadas. Inclui candidato produzido
  pelo cadastro legado real e controles financeiros/operacionais.
- browser.cjs: 6 verificacoes aprovadas, 0 reprovadas em Chrome/IndexedDB real.
  Inclui recusa antes de qualquer add/put, repeticao sem sucesso indevido,
  ausencia de recibo de sucesso e raiz confirmada ainda legivel.
- O comando `diagnostico.cliente.v1` existe SOMENTE no callback local do teste
  para observar a rejeicao; nao foi exportado/registrado no aplicativo.
- Esses 14 resultados caracterizam uma dependencia e a falha fechada. NAO sao
  aprovacao de cadastro, edicao, exclusao, proposta, anexo ou revisao no novo
  gateway. Seus ensaios funcionais/concorrrencia/equivalencia permanecem pendentes.
- Os 16 comandos anteriores nao foram alterados; suas suites nao foram
  reexecutadas por nao haver mudanca de codigo de dominio/autoridade nesta fase.

Caches permanecem Domain Services 12.16, Transaction Services 2.66 e Estoque 2.10.
Nenhum modulo novo foi incluido no index, nenhuma aba foi desbloqueada e nao ha
fallback novo para localStorage. Nenhum arquivo Desktop/POC foi modificado.

Decisao: BLOQUEADO para conclusao/ativacao do Lote 4. Nao publicar nem declarar
o salvamento de Orcamentos recuperado. Aguardar autorizacao para resolver a
dependencia causal demonstrada, sem reduzir os gates existentes.
