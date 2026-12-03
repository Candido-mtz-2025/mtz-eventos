# Lote 2 inativo: extracao financeira e limite de continuidade

## Resultado: entrega parcial, sem ativacao

Foram preparados os validadores/projecoes puros e o redutor de catalogos que JA
estavam separados da persistencia. Nao se declara a conclusao integral do Lote 2.
Os redutores monetarios completos ainda NAO foram extraidos nem registrados.
O Lote 3 nao esta liberado. Nenhum arquivo existente do aplicativo ou do Lote 1
foi alterado. Nao ha import no index, cache novo, escritor migrado ou dado real.

## Reutilizacao efetiva

Origem autoritativa de regras: assets/js/core/transaction-services.js, preservado.
Uma extracao mecanica por AST seleciona 131 declaracoes e seu fechamento lexical:

- validarFundacaoReclassificacaoReceber: criacao original, cadeia de classificacao,
  saldos, lastro, timestamps, historico, auditoria e conciliacoes;
- validarFundacaoContasPagar: fornecedores, contas, parcelas, pagamentos, estornos,
  operacoes administrativas, evidencias e conciliacoes;
- validarFundacaoClassificacoesFinanceiras: estrutura, identidade, codigos e vinculos;
- validadores das colecoes de conciliacao de ambos os dominios;
- obterProjecaoFluxoCaixaFinanceiro, obterProjecaoConsolidadoFinanceiro e
  obterResultadoFinanceiroLocacao, com seus mesmos calculos;
- dadosPlanoClassificacaoFinanceira, assinaturaPlanoClassificacaoFinanceira e
  aplicarPlanoClassificacaoFinanceira: redutor de catalogo ja existente.

Nenhum executor completo e selecionado. O gerador rejeita dependencias fora da
lista de objetos nativos; nao ha window, localStorage, IndexedDB, renderizacao,
sync, DOM, I/O, eval ou new Function nos corpos selecionados. Function no conjunto
de dependencias e somente Function.prototype.toString da inspecao legada, que a
fronteira usa exclusivamente sobre objetos internos originados de JSON.

Nao sao 131 regras reimplementadas: o artefato gerado contem os mesmos corpos,
sem edicoes semanticas, e manifesto SHA-256 por declaracao. A fonte de manutencao
continua sendo o arquivo legado. O teste --check exige igualdade byte a byte da
extracao; qualquer mudanca de origem exige regeneracao e novos testes antes de
usar o artefato. NAO carregar artefato desatualizado em producao. Uma futura
extracao fisica compartilhada pelo build legado exigira validacao propria.

Arquivos novos:

- assets/js/core/financial-kernels.generated.mjs: artefato mecanico, sem inicio de I/O;
- assets/js/core/financial-kernel-contracts.mjs: fronteiras de texto JSON e registro parcial;
- docs/INDEXEDDB_LOTE2.md: este relato.

Gerador/harness/evidencias fora do Git: ../_external-tests/indexeddb-lote2-20261029/.
build.cjs usa o parser Babel ja instalado com Playwright. Nao houve instalacao.
Exemplo: node ../_external-tests/indexeddb-lote2-20261029/build.cjs --check.

## Contratos preparados

consultarNucleoFinanceiro(regra, snapshotTexto, dataReferencia, locacaoReferencia)
aceita somente primitivas, decodifica internamente JSON estrito, valida estrutura
e retorna resultadoTexto. Nao publica nem modifica a origem. Regras disponiveis:
receber, pagar, classificacoes, conciliacoes, fluxo, consolidado e resultado.

reduzirCatalogoFinanceiroTexto(snapshotTexto, comandoTexto, metadadosTexto) opera
sobre clone interno. O comando permite apenas tipoEntidade, acao, id, referencia,
codigo, nome, classificacao, vinculoPrimario, vinculoSecundario, situacao e
dataReferencia. Metadados: operacaoId, atorReferencia e timestamp. No registro de
comandos, eles vem da autoridade, nao de campos do formulario. O redutor usa o
plano, assinatura e evidencias originais; preserva os demais campos do estado.
Nao aceita snapshots de registro enviados pelo cliente.

catalogo.operar.v1 e o unico comando preparado. Revisao esperada, identidade/epoca,
recibo idempotente, conflito e commit continuam sob responsabilidade da autoridade
do Lote 1; nao ha segunda implementacao de persistencia ou confirmacao simulada.
A autorizacao segue capacidade de bootstrap de ensaio, nao autenticacao comercial.
Os redutores/consultas nao fazem verificacao de papel de usuario sozinhos.

criarRegistroFinanceiroDeEnsaio retorna apenas os quatro validadores financeiros
reutilizados e esse comando. Nao preenche lacunas com callbacks que retornam true.
O registro ainda NAO e um validador global de importacao: falta integrar os
validadores de restauracao/migracao (inclusive historicos completos de catalogos),
conversoes, operacional e encargos. O gateway, com somente esse registro, retorna
VALIDACAO_GLOBAL_INDISPONIVEL antes de abrir um banco. Nao substituir essa barreira
por aprovacao estrutural ou permissoes ficticias.

## Dependencia estrutural encontrada

Em executarRecebimentoLocacaoTransacional (proximo da linha 3790), o calculo do
recebido anterior, plano e assinatura depende de fluxo intercalado com resolucao,
trava, leitura inicial e idempotencia. O candidato com cinco evidencias e contas/
parcelas ainda e construido dentro desse try, antes da preparacao de persistencia.

Em executarPagamentoContaPagarTransacional (proximo da linha 9468), o bloco da
clonagem ate a validacao do candidato usa locais preparados no executor: valor,
entrada, memoria, situacao, cronologia e resolucoes. Estornos e conciliacoes seguem
padrao semelhante. Nao existe hoje uma funcao pura unica que receba um comando
autoritativo e devolva todo esse plano/candidato. Separar apenas o trecho de
mutacao omitiria verificacoes anteriores, colisoes e regras idempotentes.

Por isso nao foi criado um adaptador que chama o executor com persistencia falsa,
nem uma segunda regra monetaria manual. Os mocks de I/O nos testes antigos sao
usados SOMENTE no harness externo para gerar estados de comparacao; eles nunca
fazem parte do aplicativo, dos redutores ou de transacoes IndexedDB.

Continuacao minima necessaria, dentro do Lote 2:

1. Extrair um planejador puro de recebimento/criacao/estorno AR, compartilhado
   fisicamente pelo executor legado e pelo adaptador; separar tambem a checagem
   de evidencias/idempotencia por operacao, preservando a criacao original.
2. Repetir para AP; depois conciliacoes, administrativos e reclassificacoes.
3. Comparar plano, assinatura, candidato completo e todos os retornos de falha
   com os executores aprovados. Registro nao pode aceitar somente um snapshot
   final proposto pelo cliente. O redutor deve reconstruir os fatos.
4. Integrar as provas completas da importacao, sem aprovar catalogo apenas por
   validar sua estrutura. Manter fechados dominios fora do escopo financeiro.

Nao foi iniciada essa refatoracao transversal silenciosamente. Solicitar uma
continuacao focal por sublote, com criterios de equivalencia, antes de liberar
comandos monetarios ou seguir ao Lote 3. Nada desbloqueia Orcamentos, reservas ou 7A.

## Cobertura efetivamente executada

31 verificacoes Node/VM:

- manifesto de todas as declaracoes contra a origem e ausencia de executores;
- equivalencia de validadores/projecoes na base vazia;
- pagamentos parcial/integral, conciliacao e estorno parcial AP;
- criacao AR e recebimento parcial com IDs 1, texto 1, 001, UUID e hifen;
- estorno AR preservando 500 centavos liquidos de 1001 recebidos menos 501;
- reclassificacao AR preservando a evidencia original de criacao;
- saldo sem lastro, evidencias ausentes/duplicadas e timestamp adulterado recusados;
- equivalencia integral do candidato, assinatura, historico e auditoria de catalogo;
- campos futuros, anexos e referencia tipada; extras externos recusados;
- fronteiras de JSON recusando Proxy/revogado/getters sem execucao;
- registro incompleto efetivamente bloqueado pelo gateway.

9 verificacoes Chrome/Playwright com duas abas reais:

- gate global fechado; inicializacao explicita sintetica;
- redutor real de catalogos, um commit e um conflito concorrente;
- recibo recuperavel apos perda da resposta e colisao de operacaoId;
- rollback dos quatro stores de dados E controle em falhas de escrita/commit;
- repeticao apos rollback, futuros e ausencia de localStorage/excecoes.

No browser, somente dominios NAO financeiros VAZIOS sao aceitos pelos guardas do
harness. Isso nao homologa operacional, conversao ou encargos nao vazios. Nao foi
comprovado commit IndexedDB de recebimento/pagamento/estorno: seus redutores ainda
nao existem. Esses estados foram produzidos pelos executores legados em fixtures
sinteticas e comparados em leitura, fora de qualquer transacao IndexedDB.

Nao se repetiram suites historicas extensas nem testes visuais das abas. Nao se
contabilizaram como aprovados os comandos monetarios ausentes ou migracao real.

## Riscos e decisao

- Dependencia bloqueante: faltam os planejadores monetarios puros e a validacao
  global completa. Nao declarar o Lote 2 concluido nem liberar o Lote 3.
- Risco de manutencao: extracao gerada deve ser verificada contra a origem a cada
  mudanca; nunca manter duas versoes financeiras editadas manualmente.
- Permanecem os limites do Lote 1: replay integral, continuidade apos exclusao do
  perfil, fencing de clientes antigos/remoto e autenticacao verificavel.
- Nenhum novo P0/P1 comprovado nos caminhos efetivamente executados. Isso nao e
  certificacao de comandos ainda ausentes ou de ativacao do aplicativo.

Nao houve commit, push, publicacao, migracao real ou acesso a nuvem/POCs Desktop.
