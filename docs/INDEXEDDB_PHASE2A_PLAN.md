# IndexedDB - Fase 2A: plano executavel, SEM ATIVACAO

Base: 8688d827fb338a0c7582a2cbe37ea12c464cc8cb.
Data: 2026-10-29. Aplicativo, POCs, dados reais e persistencia atual nao foram
alterados. Este documento nao autoriza correcao de achados nem implementacao
dos lotes. Orcamentos e 7A permanecem bloqueados.

## 1. Revisao focal e decisao

A fundacao reconcilia raiz/historico/auditoria/recibo ANTES de idempotencia,
reexecuta os redutores versionados, compara referencias e revisoes sem coersao,
usa uma transacao IndexedDB e so confirma em oncomplete. Configuracao e
redutores sao capacidades privadas do bootstrap, nao dados da interface.

Oito novos testes em Chrome passaram, sem repetir os 41 da Fase 1:

- adulteracao isolada do ator da auditoria;
- adulteracao da assinatura do recibo;
- revisao predecessora incorreta;
- campo extra no evento de historico;
- revisao da raiz trocada de numero para texto;
- raiz ausente com journal existente, inclusive tentativa de reinicializar;
- adicionar novo tipo de comando mantendo o redutor historico;
- retirar o redutor historico: falha fechada, sem reescrever registros.

Nos seis casos de adulteracao, leitura, consulta de recibo, repeticao e nova
inicializacao exigiram OPERACAO_REQUER_RECUPERACAO; os quatro stores permaneceram
iguais aos anteriores a tentativa. Isso nao e assinatura contra administrador
local nem comprova validade contabil de um JSON inicial.

Nao foi comprovado P0/P1 novo dentro do contrato INATIVO da fundacao. A ativacao
continua REPROVADA enquanto as dependencias desta matriz estiverem pendentes.

### P1 comprovado em escritor legado, sem correcao autorizada

modules/locacoes.js:2365, selecao em 2371, cancelarLocacao: ao pedir o ID textual
"1" com registros numero 1 e texto "1", a funcao escolhe/cancela o numerico.
modules/locacoes.js:3008-3010, reservarEstoqueDaLocacao: a mesma selecao incorreta
entrega a locacao numerica ao servico de reserva. As duas funcoes usam String.
render/locacoes.js:398 e 405 transportam o ID bruto em data-arg, perdendo tipagem.

Reproducoes: funcoes reais em VM, confirmacao/permissao e efeitos de persistencia
simulados. Duas reproducoes confirmadas; nao equivalem a teste financeiro ou de
estoque completo. Corrigir por autorizacao posterior, com referencia tipada
emitida pelo render, resolucao exata e unica dentro do comando e ausencia de
mutacao em erro. Nao afrouxar validadores nem resolver por nome/igualdade textual.

## 2. Fronteira unica proposta

Interface PRIVILEGIADA futura, nao implementada:

    gateway.preparar(tipoVersionado, entradaConfiavelDominio)
      -> ticket opaco, operacaoId estavel e revisao esperada
    gateway.executar(ticket)
      -> Promise<commit confirmado | conflito | negacao | recuperacao>
    gateway.consultarResultado(ticketOriginal)
      -> recibo original + snapshot e revisao VIGENTES
    gateway.lerEstadoConfirmado()
      -> snapshot validado, identidade/epoca da base e revisao

Somente o bootstrap seleciona a autoridade. UI nao escolhe nome de banco,
validador, redutor, raiz substituta, ator, permissao ou porta de publicacao.
Nao adicionar um comando publico gravarSnapshot(arbitrario).

O dominio recebe snapshot autoritativo, entrada capturada e contexto estavel.
Resolve referencias tipadas, constroi candidato e evidencias, valida a raiz
inteira e devolve candidato/resultado SEM I/O, render, sync ou publicacao.
A fundacao decide revisao/recibo/commit. A publicacao privada ocorre depois.

### Preservar os executores financeiros, nao encena-los

Os executores atuais em transaction-services.js possuem I/O e publicacao:
exemplo pagamento em 9468, escrita em 9645, releitura e publicacao seguintes.
NAO podem ser chamados diretamente no redutor IndexedDB, nem receber um falso
salvarLocal de sucesso para simular um commit. Nao usar mocks em producao.

Extrair seus nucleos puros DENTRO das fronteiras privadas existentes e fazer os
orquestradores antigo e futuro chama-los. Preservar codigo/semantica de regras,
assinaturaPlano, cinco evidencias, cronologia, tipos e validadores integrais.
Nao recriar formulas, nem substituir reconciliacao por igualdade de snapshots.

- Entradas financeiras continuam passando por suas fabricas privadas; a ponte
  serializa apenas DTOs internos derivados das entradas marcadas, nunca objetos
  arbitrarios ou snapshots da UI. Nao aceitar copia superficial como marca.
- Datas, IDs planejados e dataReferencia sao capturados/validados uma vez e
  integram o comando canonico; nenhum redutor le Date.now ou estado global.
- Permissao baseada nos dados da base deve ser conferida contra o snapshot
  AUTORITATIVO dentro do comando, nao apenas config antigo da memoria. O callback
  de identidade local nao autentica pessoas nem desbloqueia a 7A.
- Evidencias financeiras antigas dentro do snapshot nao sao recibos IndexedDB:
  sao validadas na importacao. O journal novo comeca no evento de importacao e
  nao inventa recibos retroativos para operacoes do localStorage.
- Auditar uma operacao financeira no snapshot e na infraestrutura sao camadas
  distintas; nao inserir uma segunda evidencia financeira em logsAuditoria.
- operacaoId financeiro original nao muda. Se houver IDs iguais em dominios
  diferentes, definir previamente namespace estavel para o ID da infraestrutura
  e preservar o ID original nas evidencias. Nao fazer mapeamento improvisado.
- Preservar o ticket/DTO canonico pendente antes do envio, inclusive IDs/datas,
  para recuperar apos recarga sem regenerar timestamps. Registro de intencao
  nao e fonte financeira; deve ser validado novamente. Se perdido, exigir
  consulta administrativa autorizada de recibo, nao repetir com nova identidade.

### Regras comuns de interface (aplicam-se a TODAS as linhas da matriz)

Todos os escritores passam a async/await, inclusive callbacks de FileReader,
confirmacoes e bootstrap. Nao basta enfileirar salvarLocal e manter os callers.
O formulario continua em draft local, separado da raiz. Desabilitar duplo envio
e apenas ergonomia; idempotencia e revisao ficam na autoridade.

U = apos commit, validar/publicar pela porta privada uma vez, renderizar os
consumidores, fechar/limpar formulario e mostrar sucesso. Falha/conflito preserva
draft e raiz; nenhuma renderizacao como confirmado nem sincronizacao de candidato.
Publicador ignora snapshots mais antigos que a revisao ja publicada; mesma
revisao com conteudo diferente exige recuperacao. Broadcast e so invalidacao.

B = bootstrap aguarda validacao e commit antes de publicar/habilitar abas.
I = campo de checklist usa draft/pendencia visivel; debounce pode agrupar edicoes
nao monetarias, nunca publicar antes de commit ou perder a ultima alteracao.
N = navegar somente depois da confirmacao; conflito mantem a tela/draft.
E = exportar arquivo preservado NAO confirma commit. Arquivamento so apos copia
verificada, sem excluir provas; restauracao so apos validar e confirmar.
P = PDF pode ser gerado sem mutacao; informar separadamente falha em registrar
o evento. Nao desfazer/gravar novamente a proposta porque download falhou.

Sync apos commit vira outbox de versoes confirmadas. Falha de upload nao desfaz
commit local e nao autoriza novo pagamento/recebimento. Inicialmente desativada
ate o contrato remoto seguro; nada sera conectado a nuvem nesta preparacao.

## 3. Matriz dos 41 pontos legados

Prioridade F = financeiro ou raiz completa; A = outros escritores que podem
republicar a raiz; todos sao bloqueadores do corte. Numeros sao da fonte atual.
Funcoes internas/callbacks estao identificadas, nao contadas como novo escritor.
Tipos de comando abaixo sao contratos PROPOSTOS, nao APIs ja implementadas.

| # | Pr. | Arquivo:linha / funcao | Dados e dependencias | Comando necessario | UI/async e teste focal |
| --- | --- | --- | --- | --- | --- |
| 01 | F | core/audit.js:39 limparLogsAntigos | logsAuditoria; permissoes; preservar provas monetarias | auditoria.limparApresentacao.v1 | U; limite 90 dias/1000 logs sem apagar evidencias |
| 02 | F | core/storage.js:893 sincronizar(carregar) | raiz inteira; fetch, migracao, config e backup | dados.importarNuvem.v1 | B/U/E; conflito remoto, raiz velha, callback tardio |
| 03 | F | core/storage.js:998 restaurarBackupEmergencia | raiz inteira, JSON interno validado | dados.recuperarEmergencia.v1 | B/E; backup invalido, identidade e checkpoint |
| 04 | F | core/storage.js:1054 tentarRecuperacaoAutomatica | raiz inteira, selecao de backup | dados.prepararRecuperacao.v1; ativacao explicita | B/E; nunca ativar fallback automatico apos corte |
| 05 | F | core/storage.js:1131 carregarLocal, primeira instalacao | raiz inicial/config | base.criarExplicitamente.v1 | B; ausencia nao e prova de primeira instalacao |
| 06 | F | core/storage.js:1147 carregarLocal, normalizacao | raiz completa, migradores e prova de equivalencia | base.migrarEsquema.v1 | B; migracao idempotente e interrupcao |
| 07 | F | modules/backup-tools.js:189 restaurarBackup, FileReader/confirmarRestauro | raiz completa, permissao revalidada, arquivo | dados.restaurar.v1 | E/U; revogacao durante leitura, importacao atomica |
| 08 | F | modules/backup-tools.js:245 arquivarHistorico, faxina | devolucoes orfas, vinculos com locacoes | manutencao.tratarOrfaos.v1 | E/U; diagnosticar sem apagar prova ou inferir ID |
| 09 | F | modules/backup-tools.js:284 arquivarHistorico, executarArquivamento | locacoes/devolucoes/auditoria; download | historico.arquivar.v1 | E/U; nao excluir locacao usada por cinco evidencias |
| 10 | A | modules/checklist.js:160 adicionarModeloAoChecklist | checklistMontagem, modelo, cliente/locacao atual | checklist.adicionarModelo.v1 | U; modelo inativo/ausente, referencia tipada |
| 11 | A | modules/checklist.js:172 removerItemChecklistMontagem | checklistMontagem, indice atual | checklist.removerItem.v1 | U; ID estavel do item, indice velho nao seleciona outro |
| 12 | A | modules/checklist.js:201 limparChecklistMontagem, confirmacao | montagem/conferencia, contexto e referencias | checklist.limparDraftPersistido.v1 | U; confirmacao tardia e conflito |
| 13 | A | modules/checklist.js:795 preencherChecklistComLocacao | checklistsGerados/montagem/conferencia/locacao; modelos | checklist.gerarOuAbrir.v1 | U; abrir existente e leitura; gerar uma unica vez |
| 14 | A | modules/checklist.js:1041 atualizarConferenciaChecklist | checklistConferencia, resumo da locacao | checklist.atualizarConferencia.v1 | I/U; rajada de inputs, conflito sem perder draft |
| 15 | A | modules/checklist.js:1208 atualizarCabecalhoChecklistDaLocacao | cabecalho/resumo persistido na locacao | checklist.atualizarCabecalho.v1 | I/U; locacao exata, campo autorizado |
| 16 | A | modules/checklist.js:1219 voltarParaLocacaoDoChecklist | resumo/conferencia antes de navegar | checklist.confirmarResumo.v1 | N/U; falha nao navega nem descarta edicao |
| 17 | A | modules/checklist.js:1776 adicionarLinhaManualMontagem | checklistEtapasMontagem | checklist.adicionarEtapa.v1 | U; ID planejado unico, repeticao |
| 18 | A | modules/checklist.js:1795 atualizarLinhaMontagem | etapa/campo/valor; hoje indice | checklist.atualizarEtapa.v1 | I/U; campo invalido, tipos, indice obsoleto |
| 19 | A | modules/checklist.js:1804 removerLinhaMontagem | checklistEtapasMontagem | checklist.removerEtapa.v1 | U; exclusao exata e concorrente |
| 20 | A | modules/clientes.js:200 salvarLocador | locadores, dados fiscais e contatos | cliente.cadastrar.v1 | U; IDs planejados e duplicidade explicita |
| 21 | A | modules/clientes.js:260 salvarEdicaoLocador | cadastro exato e campos futuros; selecao privada | cliente.editar.v1 | U; 1 distinto de texto 1, preservar vinculos |
| 22 | F | modules/config.js:210 salvarConfig | config, logo, email/perfil, valorKm e permissoes | configuracao.editar.v1 | U; FileReader antigo, revogacao e config autoritativo |
| 23 | A | modules/estoque.js:547 salvarModeloChecklist | modelosChecklist + auditoria | modeloChecklist.cadastrar.v1 | U; modelo + log juntos, nome duplicado |
| 24 | A | modules/estoque.js:576 excluirModeloChecklist | modelo e dependencias/historicos | modeloChecklist.destinar.v1 | U; vinculos existentes e historico intacto |
| 25 | A | modules/estoque.js:773 salvarModeloChecklistForm | componentes do modelo + auditoria | modeloChecklist.editar.v1 | U; falha no meio da lista e campos futuros |
| 26 | F | modules/importacao.js:213 finalizarImportacao, dentro processarExcelInteligente/FileReader | pecas, tipos/Geral, movimentacoes, stats; hoje muta durante loop | estoque.importarLote.v1 | E/U; validar lote todo antes, IDs exatos e sem associacao ambigua por nome |
| 27 | F | modules/locacoes.js:2330 finalizarLocacao/concluirCriacaoLocacao | locacao, financeiro inicial, snapshot reserva, auditoria e carrinho | locacao.criar.v1 | U; nao limpar carrinho antes, centavos e colisao de ID |
| 28 | F | modules/locacoes.js:2408 cancelarLocacao, confirmacao | status/fluxo/historico/reserva e auditoria | locacao.cancelar.v1 | U; P1 de ID tipado, direitos e referencias financeiras |
| 29 | F | modules/locacoes.js:3036 reservarEstoqueDaLocacao/executarReserva | pecas, reserva, movimentacoes, historicos | locacao.reservar.v1 | U; P1 de ID tipado, saldo/estoque atomicos |
| 30 | A | modules/propostas.js:2932 aplicarConfigOrcamentoProposta, modo padrao | config fiscal/comercial/km/categorias orcamento | proposta.configurarPadroes.v1 | U; modo atual continua draft, sem motor fiscal novo |
| 31 | A | modules/propostas.js:3814 salvarAnexoProposta | anexos/historico/auditoria da proposta exata | proposta.vincularAnexo.v1 | U; URL validada, IDs e futuro preservados |
| 32 | A | modules/propostas.js:3852 removerAnexoProposta, confirmacao | vinculo local do anexo + auditoria | proposta.desvincularAnexo.v1 | U; nao apagar arquivo externo, callback tardio |
| 33 | A | modules/propostas.js:3881 registrarGeracaoPdfProposta | log de geracao, nao o PDF financeiro | proposta.registrarDocumento.v1 | P/U; gerar PDF nao vira segundo salvamento da raiz |
| 34 | F | modules/propostas.js:6746 atualizarStatusProposta | proposta, datas de status e historico | proposta.alterarStatus.v1 | U; aprovar/cancelar exato; convertida usa comando de conversao |
| 35 | A | modules/propostas.js:6833 duplicarProposta | nova identidade/codigo, snapshots, sem anexos por regra atual | proposta.duplicar.v1 | U; preservar a original e repetir sem duplicar |
| 36 | A | modules/propostas.js:6920 criarNovaRevisaoProposta | revisao/cadeia/anexos referenciados e auditoria | proposta.revisar.v1 | U; IDs e numeros de revisao planejados, cadeia antiga preservada |
| 37 | F | modules/propostas.js:6963 excluirProposta, confirmacao | proposta e vinculos; auditoria | proposta.destinar.v1 | U; nao excluir proposta convertida/evidencias; confirmar politica existente |
| 38 | A | modules/shared-actions.js:27 removerItem, confirmacao | clientes/tipos; pecas ja delegadas | cliente.destinar.v1 / tipo.destinar.v1 | U; sem igualdade frouxa, dependencias financeiras e operacionais |
| 39 | A | modules/tipos.js:30 salvarTipo | tipos, selecao de estoque | tipo.cadastrar.v1 | U; ID/codigo/nome conforme regra, conflito e Geral |
| 40 | A | modules/tipos.js:89 salvarEdicaoTipo | tipo exato, nome/descricao | tipo.editar.v1 | U; 1/texto 1/001, nao mutar referencia |
| 41 | F | modules/transporte.js:571 criarTransporteDaLocacao, opcoes.persistir | entrega/retirada e vinculo; hoje push na raiz | transporte.criarVinculado.v1 ou construtor puro dentro da conversao | U; sem escrita independente, inclusive chamada direta |

salvarLocal (core/storage.js:1075) e a borda central destas chamadas, nao um
42o chamador. persistirSnapshotLocalConfirmavel:392, setItem:450 e setItem:1101
tambem precisam deixar de ser portas de escrita no build ativo. Atualizacao
do metadado mtzUltimaEdicao nao e commit nem controle de revisao.

### Escritores/efeitos indiretos, alem dos 41

- core/audit.js registrarLog:1-19 muta e trunca logsAuditoria em 1000 registros.
  Nao chamar depois de commit para completar auditoria. Gerar a evidencia no
  candidato. Verificar risco de truncar auditorias financeiras; nao apagar
  provas para reproduzir um limite de exibicao. Politica de retencao e gate.
- modules/estoque.js obterOuCriarTipoGeral:51 e render/cadastros.js updateSelects
  perto de 270 criam Geral na memoria. Renderizacao deve virar leitura; criacao
  necessaria entra explicitamente no comando de cadastro/importacao/seed.
- core/domain-services.js registrarMovimentacaoEstoque (perto de 2418-2448) e
  mutadores de status/reserva/historico precisam operar no candidato recebido,
  nao em window.movimentacoesEstoque ou raiz global.
- modules/importacao.js garantirCategoriaGeral, definirOuCriarCategoria e
  cadastrarItemSeNovo sao parte do mesmo lote, nao comandos/parciais por linha.
- core/storage.js aplicarDadosSistema, registrarLogsMigracaoV12 e bootstrap
  precisam separar decodificacao pura de publicacao; nunca chamar a carga antiga
  depois do corte. Falha nao pode cair no ramo reset_erro_local.
- Callbacks assincronos de logo, backup e confirmacoes devem conferir identidade,
  revisao e permissao novamente quando o comando efetivamente for executado.
- modules/estoque-destinacao.js, modules/devolucoes.js e renders financeiros sao
  chamadores das transacoes abaixo, mesmo sem salvarLocal direto.
- Preferencias visuais/tokens/filtros em outras chaves nao sao uma segunda
  autoridade financeira, mas nao podem transportar snapshots para gravacao.

## 4. Matriz dos executores ja aprovados

Arquivo comum: assets/js/core/transaction-services.js. Todos: extrair/reutilizar
nucleo puro, orquestrador aguarda commit, publica com porta privada e retorna
evidencia; UI segue U. Nao usar o executor inteiro dentro de um redutor.

| Executor / linha | Candidato e dependencias | Tipo de comando / regressao focal |
| --- | --- | --- |
| executarRecebimentoLocacaoTransacional:3788 | locacao, conta/parcela, recebimento, historicos/auditoria | receber.registrar.v1; parcial/total, centavos, cinco provas |
| executarEstornoRecebimentoTransacional:4825 | recebimento original, estorno e saldos | receber.estornar.v1; limite, cronologia e provas |
| executarCriacaoContaReceberTransacional:5504 | conta/parcelas, catalogos, locacao e criacao original | receber.criar.v1; classificacao, legado, saldo sem lastro |
| executarReclassificacaoContaReceberTransacional:9208 | classificacao vigente/cadeia, locacao e auditoria | receber.reclassificar.v1; preservar criacao, repeticao antiga |
| executarCadastroFornecedorTransacional:8625 / executarCriacaoFundacaoPagar:8366 | fornecedor, referencia e auditoria | fornecedor.cadastrar.v1; tipo do ID e idempotencia |
| executarCriacaoContaPagarTransacional:8629 / executarCriacaoFundacaoPagar:8366 | conta/parcelas, fornecedor, catalogos/vinculos | pagar.criar.v1; 10000 em 3334+3333+3333 |
| executarReclassificacaoContaPagarTransacional:8778 | snapshots vigentes, historicos, locacao e auditoria | pagar.reclassificar.v1; adulteracao convergente |
| executarPagamentoContaPagarTransacional:9468 | pagamento, conta/parcela, fornecedor, locacao, comprovante | pagar.pagar.v1; cinco provas, snapshot privado imutavel |
| executarEstornoPagamentoContaPagarTransacional:9758 | pagamento/estorno original, saldos e provas | pagar.estornar.v1; conteiner da locacao exato, dominios separados |
| executarOperacaoAdministrativaContaPagarTransacional:10026 | vencimento/cancelamento/encerramento e evidencias | pagar.administrar.v1; realizado preservado, projecao correta |
| executarConciliacaoPagamentoPagarTransacional:10794 / executarDesconsideracaoConciliacaoPagamentoPagarTransacional:10799 | conciliacao, pagamento e cinco evidencias | pagar.conciliar.v1 / pagar.desconsiderar.v1; sem nova saida |
| executarConciliacaoFinanceiraTransacional:12164 / executarDesconsideracaoConciliacaoTransacional:12168 | conciliacao de recebimento/locacao e auditoria | receber.conciliar.v1 / receber.desconsiderar.v1; sem nova entrada |
| executarOperacaoClassificacaoFinanceiraTransacional:6201 | categorias/centros, referencias, historicos | catalogo.operar.v1; inativacao nao altera snapshots antigos |
| executarConversaoPropostaLocacaoTransacional:13041 | proposta, cliente, locacao, entrega, retirada e auditoria | proposta.converter.v1; uma unica transacao multi-colecao |
| executarAjusteReservaLocacao:1247 | locacao/itens/estoque, tombstones, movimentos e provas | locacao.ajustarReserva.v1; proteger raiz financeira completa |
| executarDevolucaoLocacaoTransacional:1892 | devolucao, pecas, itens, saldos operacionais/historicos | locacao.devolver.v1; parcial/total, impossivel sobrescrever recebimento |
| executarAlteracaoPecaTransacional:2494 | pecas, movimentos, referencias e historicos | estoque.operar.v1; alteracao/destinacao e campos futuros |
| executarConclusaoChecklistTransacional:2762 / executarReaberturaChecklistTransacional:3066 | checklist, locacao, historicos e auditoria | checklist.concluir.v1 / checklist.reabrir.v1; estado e permissao |
| executarOperacaoTransporteTransacional:13474 | transportes, operacao, auditoria e vinculo exato | transporte.operar.v1; quatro acoes e assinatura integral |
| executarEncargoFinanceiroTransacional:6468 | 7A bloqueada | NAO HABILITAR; persistencia unica nao oferece identidade verificavel |

## 5. Lotes pequenos e criterios de conclusao

Todos os lotes abaixo sao propostas para autorizacao posterior. NENHUM deles
pode ativar apenas uma aba enquanto outros escritores da mesma raiz ficarem
habilitados. Trabalhar diretamente nos modulos reais, com caminho novo inativo
e fixtures sinteticos, nao iniciar outra POC.

| Lote | Entrega/arquivos principais | Testes e gate de saida |
| --- | --- | --- |
| 0 | Autorizar correcao do P1 de IDs em locacoes/render; obter contrato/codigo do sync remoto; fixar politicas de retencao e versao | dois repros passam a rejeitar/separar IDs; provar origem e alcance do bloqueio remoto |
| 1 | gateway de comandos inativo, codec legado puro, contratos versionados; indexeddb-authority, state-adapter, state, migrations | JSON original intocado, validador GLOBAL de AR/AP/catalogos/7A/bindings, tokens hostis, esquema/recibo, identidade da base |
| 2a | extrair nucleos de recebimentos/criacao/estornos AR, conservar orquestrador legado | comparar candidato/assinaturas/provas com executor atual; saldos sem lastro, orfaos, cronologia e conflitos |
| 2b | pagamentos/estornos/criacao AP e fornecedores | centavos, cinco provas, conteiner tipado, falhas no meio e idempotencia |
| 2c | conciliacoes, administrativos, reclassificacoes e catalogos | antes/depois integralmente iguais ao comportamento aprovado; sem movimento extra e sem recalcular historia |
| 3a | reserva/devolucao e pecas; transaction-services/domain-services/devolucoes/estoque-destinacao | concorrencia com pagamento/recebimento, tombstones, estoque parcial, snapshot futuro |
| 3b | criacao/cancelamento de locacao, transporte e conversao de proposta | cliente+proposta+locacao+entrega+retirada atomicos, tipos exatos, falha antes/depois de commit |
| 4a | Clientes e Tipos, exclusoes compartilhadas e Geral | rejeitar ambiguidade, preservar vinculos, render nao grava, permissao |
| 4b | Orcamentos salvar/status/config/anexos/documentos/revisoes/duplicacao/exclusao | atualizar SO o registro exato; futuro/revisoes/anexos intactos; nenhum recalculo de outras propostas; sem falso sucesso |
| 5a | modelos/checklists/conferencia/etapas | inputs em draft, ordem, debounce, callback tardio, navegacao apos commit |
| 5b | config/logo e auditoria | revogacao em callback, retencao das provas, sem gravacoes tardias |
| 5c | importacao/backup/arquivamento/recuperacao | lote unico, hash/original, importacao financeira invalida sem efeitos, arquivos protegidos e sem downgrade |
| 6 | bootstrap, controle de corte/identidade, PWA/cache, contrato/outbox remoto e portas legadas fechadas | executar ensaio com build antigo REAL e novo, interrupcoes em todos os estados, fences locais/remotos comprovados |
| 7 | habilitacao controlada apos todas as linhas anteriores | zero escritor residual; testes cruzados das Etapas 1-6, uma autoridade, restore do envelope completo; autorizacao expressa |

Gate de cada lote: nao alterar valores/regras para fazer testes passarem. Um
problema preexistente deve virar achado reproduzido e autorizacao de correcao,
nao refatoracao silenciosa. Os lotes 2/3 sao prioritarios por risco financeiro,
mas NAO ativam producao antes dos lotes 4/5/6.

Arquivos adicionais previstos: modulo gateway inativo e codec puro (nomes a
definir na implementacao), os 13 arquivos legados, transaction-services,
state-adapter, state, migrations, recovery-services, domain-services, renders
locacoes/cadastros/financeiros, ui/eventos, core/app, ui/pwa, sw.js e index.html.
core/sync.js so no contrato de sessao/remote; o envio de DADOS atual fica em
storage.js. Nao modificar as POCs Desktop nem reescrever as projecoes financeiras.

## 6. Corte de autoridade: protocolo, nao uma flag

### 6.1 Precondicoes obrigatorias

1. Todos os escritores do NOVO build usam gateway; toda publicacao e protegida.
   As portas salvarLocal/persistirSnapshotLocalConfirmavel e os caminhos de
   aplicarDadosSistema legado falham fechados no modo ativo. Nao apenas esconder
   botoes. Chamadas diretas tambem nao gravam nem publicam.
2. Novo bootstrap valida um manifesto de build/esquema/versoes dos redutores e
   nao ativa modulos misturados. sw.js:recursoCritico atualmente nao inclui .mjs;
   planejar versao/hash para ES modules e teste de cache misto. SKIP_WAITING e
   recarregar pagina nao constituem prova de quiescencia nem retencao de draft.
3. Codigo servidor de sincronizacao nao esta disponivel/validado nesta fase.
   O cliente atual envia snapshot completo sem revisao condicional; ignorar
   script.google.com no SW deixa POSTs antigos fora de qualquer bloqueio local.

### 6.2 Clientes antigos: o que pode e nao pode ser garantido

Um JS antigo ja carregado pode ignorar flags, mensagens e locks novos. Nao existe
garantia de impedir setItem de uma aba offline nao cooperativa somente publicando
outro index.html. Ele ainda pode informar sucesso na versao antiga. Nao afirmar
o contrario. Fechar portas no NOVO build nao fecha portas no JS ja executando.

Local: a nova autoridade fica em banco/epoca distintos; o build antigo inspecionado
nao escreve IndexedDB. Depois do corte, NUNCA importar automaticamente mtzBackup
ou aplicar um snapshot antigo da nuvem. Assim uma escrita antiga nao sobrescreve
a raiz nova. Isso protege o destino, mas nao torna aquela operacao antiga valida
nem garante captura de trabalho realizado em cliente nao encerrado.

Origem/empresa: exigir janela de manutencao e encerramento confirmado dos clientes
de origem antes da exportacao final. Outro caminho de URL NAO separa origem;
se for necessario isolamento por origem, sera outro host/subdominio/porta e
uma migracao explicita autorizada, nao apenas /v2/ no mesmo GitHub Pages.
Sem conseguir comprovar congelamento da origem, bloquear a ativacao.

Remoto: bloquear o namespace/base antiga no SERVIDOR ou impedir que credenciais/
endpoint antigos alcancem o destino novo. Contrato minimo proposto: baseId,
epocaAutoridade, versaoMinimaProtocolo, revisaoRemotaEsperada, operacaoId e hash
do pacote; comparacao/gravacao atomicas e rejeicao de protocolo/epoca antigos.
Timestamp do cliente, cabecalho de build editavel ou URL nova sozinhos nao bastam.
Autorizacao de acesso e validacao de empresa pertencem ao servidor, nao ao email
editavel. Nao aproveitar esta dependencia para desbloquear a 7A.

Prova requerida antes de ativar: em homologacao isolada, executar uma copia do
build antigo com token de TESTE e tentar seus POSTs atuais. O servidor deve
recusar sem alterar o hash/revisao do destino novo. Repetir com requisicao em voo,
reconexao tardia, outra maquina/perfil e retry. Isto NAO foi executado no endpoint
real, que nao foi acessado. Sem contrato comprovado, sync bidirecional fica
desligado no novo build e novo destino de backup permanece inacessivel ao legado.
Nao alegar que desligar sync apenas no novo build bloqueia o cliente antigo.

### 6.3 Preparar, importar e ativar

1. Identificar base/empresa e fonte aprovada; parar escritores e uploads na
   janela de manutencao. Exportar JSON original + hash, tamanho e manifesto de
   origem. Preservar arquivo FORA do localStorage que abas antigas podem alterar.
   Nao deletar nem sobrescrever o JSON antigo.
2. Decodificar por fabrica interna de JSON; executar migracao pura e validacao
   GLOBAL, nao somente categorias ou estrutura de arrays. Incluir financeiro
   dos dois dominios, cinco evidencias, cadeia de reclassificacao, assinaturas,
   vinculos, orfaos, IDs duplicados/tipados, timestamps e campos futuros.
   Estado nao comprovavel exige recuperacao explicita, nao inventar evidencias.
3. Validar e guardar o snapshot de origem aprovado, nao recapturar uma raiz
   mutavel da UI no momento do commit. Registrar a prova de origem e destino.
4. Estender a fundacao, por autorizacao, com identidade/epoca/estado de corte e
   API de exportacao/restauracao do envelope. Sugestao: store controle no formato
   2, incluido na MESMA transacao de raiz/journal/recibo. O formato 1 atual rejeita
   campos/lojas extras; nao colocar metadados a escondidas nem alterar essa regra.
5. Commit de importacao inclui baseId, epoca, hash do original, versao do modelo,
   registry de comandos e estado ACTIVE. Antes desse commit nenhuma aba escreve
   no destino; durante preparacao, nenhuma aba escreve na origem. A fronteira
   publica so depois da confirmacao de importacao e da releitura validada.
6. Na partida seguinte, consultar controle do banco e manifesto de migracao;
   nao depender de flag isolada do localStorage. A copia externa/marker auxilia
   continuidade, mas nao e prova criptografica contra administrador local.
7. Sincronizar apenas pacote confirmado/validado da epoca correta. Inicialmente
   recomendar um unico dispositivo escritor; varias abas compartilham o banco.
   Varios computadores offline exigem protocolo adicional de conflitos; nao
   compartilhar snapshots por ultimaEdicao nem presumir que IndexedDB os coordena.

### 6.4 Interrupcao e recuperacao

| Ponto de falha | Comportamento obrigatorio |
| --- | --- |
| antes do export/hash | nenhuma mutacao; repetir preparacao com origem parada |
| arquivo invalido / validador falha | zero banco ativo, publicacao, sync ou backup de seguranca que substitua o original |
| durante importacao | abort atomico; destino nao ACTIVE; original preservado; retomar explicitamente |
| commit confirmado, resposta perdida | consultar recibo/ticket estavel; nao importar de novo nem gerar outra identidade |
| commit confirmado, erro de publicacao | bloquear edicao, reler/validar estado confirmado; nao regravar raiz antiga |
| manifesto auxiliar ausente, banco existente | verificar identidade/controle e exigir procedimento explicito; nao substituir banco |
| banco ausente/corrompido apos migracao | bloquear, preservar diagnostico; restaurar envelope em temporario e validar antes de ativar |
| schema/redutor historico nao suportado | exigir versao compativel; nunca recuperar backup antigo por cima de banco futuro |
| banco E marcador apagados/evictados | estado de continuidade desconhecido; nao tratar automaticamente como instalacao nova |
| cliente antigo reconecta | rejeicao remota/quarentena; nao mesclar ou importar automaticamente |

Backup futuro precisa incluir controle, raiz, journal, auditoria, recibos e
manifesto/hash em leitura consistente, nao apenas o JSON do aplicativo. Restore
valida compatibilidade, continuidade e checkpoint confirmado, em banco temporario.
Ativacao deve ser protegida pelo protocolo de autoridade, nao troca de nome de DB
durante operacoes. Definir RPO explicitamente; nao prometer recuperar transacoes
mais novas que o ultimo backup integro. Nao implementar isso nesta preparacao.

Rollback antes do primeiro commit novo: apenas procedimento controlado que
confirme origem ainda integra e feche destino. Depois de novos commits, voltar
ao JSON original e perda de dados: bloquear downgrade automatico e exigir
exportacao/recuperacao compativel com TODO o historico confirmado.

## 7. Bloqueios e aceite para a proxima autorizacao

- P1 de selecao tipada em cancelar/reservar locacao comprovado: corrigir depois
  de autorizacao; nao altera-lo dentro da revisao focal.
- Falta validador global puro/registro versionado dos dominios reais. O callback
  da Fase 1 e uma capacidade, nao uma integracao financeira concluida.
- A fundacao de formato 1 nao possui identidade/epoca da base nem backup/restore
  do envelope completo. Estes contratos sao prerequisites de ativacao, nao
  defeitos ocultados por um booleano de bootstrap.
- Nao ha prova de fencing remoto nem de encerramento de todos os escritores
  antigos. Nao declarar bloqueio de abas offline nao cooperativas.
- Politicas de limpeza/arquivamento e log generico precisam preservar as provas
  que os validadores financeiros ja exigem; validar antes de migrar seus comandos.
- Escalabilidade da reexecucao integral de snapshots/journal precisa de medicao
  de quota/tempo/memoria antes de base real. Nao descartar recibos para otimizar.
- Persistencia transacional local nao resolve identidade comercial/segregacao
  de aprovacao. 7A permanece bloqueada; P2 de foco/rolagem fora do escopo.

Decisao: plano pronto para orientar lotes autorizados; ativacao NAO liberada.
Nenhum executor, aba, dado real, POC, cache ou contrato de nuvem foi modificado.
Nenhum git add, commit, push ou publicacao. Evidencias novas no harness existente:
../_external-tests/indexeddb-fundacao-20261029/phase2a-review-results.json.
