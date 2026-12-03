# Configuracao composta de Orcamentos (ensaio inativo)

## Escritor e fronteira

`aplicarConfigOrcamentoProposta` tem dois caminhos: aplicar no formulario
aberto, sem gravar a raiz, ou salvar o padrao global. No segundo, o legado
persiste em conjunto `padroesOrcamento` (globais, politica de custos, regras
de categoria e matriz fiscal), `categoriasOrcamento`,
`valorKmFretePadrao` e `perfilFiscalEmpresa`. O editor de categoria e o
editor da matriz alteram o rascunho desse mesmo salvamento.

`config.orcamento_salvar.v1` reconstroi os quatro blocos no mesmo commit.
Os comandos ja existentes `config.orcamento_frete_padrao.v1` e
`config.perfil_fiscal_confirmar.v1` continuam independentes. O comando
composto exige permissao `configuracao` e a revisao esperada do journal.
Nenhum store, executor de publicacao ou integracao com as abas foi criado.

## Entrada e regras

O DTO aceita patches de `globais`, `matrizFiscal`, `perfilFiscal`,
`valorKmFretePadrao` e operacoes em `categorias`. Nao aceita a raiz final,
campos derivados, metadados de politica, identidade da operacao no corpo
nem snapshots de proposta. Um campo omitido parte da raiz autoritativa.
O espelho AST expoe os normalizadores que ja estavam nas 115 declaracoes;
as formulas e os hashes de cada declaracao permanecem os mesmos.

Categorias existentes usam `categoria-orcamento:` com referencia tipada
e slug exato. Inclusao sem referencia deriva um slug livre da mesma regra
legada. Desativacao conserva o ID; exclusao nao existe nesse fluxo. O comando
recusa catalogos ambiguos, reidentificacao, referencia desconhecida e
edicoes que mudem a resolucao de categorias de propostas ou auditorias.
Extensoes existentes sao preservadas por identidade em ambas as listas
de categorias e por chave nos objetos de configuracao.

Identidade existente de emitente nao pode ser apagada ou trocada por esse
comando. Alteracoes de formatacao que mantenham a identidade sao aceitas.
`validadoPorContador` e um campo administrativo, nao uma autenticacao.
O perfil marcado como validado exige identificacao, regime e responsavel.

## Replay e limites

O evento de configuracao e registrado no journal, com auditoria, recibo e
snapshot por revisao. Nenhum registro de proposta ou auditoria anterior
e regravado; o replay comercial continua usando a configuracao da revisao
que precede cada evento. Novos orcamentos mantem bases e aliquotas
individualizadas. Alteracoes convergentes sem o comando correspondente
sao rejeitadas na reconstrucao.

A paridade compara os quatro blocos de configuracao completos com o
escritor legado em tres cenarios. Preservacao de extensoes e protecoes de
referencias foram testadas separadamente; nao se replica a mutacao de
rascunho do DOM nem a publicacao legada. Os ensaios usam somente dados
sinteticos, em `../_external-tests/indexeddb-proposal-config-20261104/`.

Configuracoes comerciais e fiscais estao migradas no perfil de ensaio.
A conversao continua bloqueada ate validacao conjunta de cliente,
proposta, locacao, estoque, financeiro, transporte e auditoria. Antes
de ativar, ainda e necessario avaliar a capacidade do replay integral.
O cache Propostas permanece 4.30 e o Salvar legado continua bloqueado.
