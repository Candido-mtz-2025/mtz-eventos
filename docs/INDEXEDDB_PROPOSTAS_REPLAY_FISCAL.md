# Replay fiscal de propostas (ensaio inativo)

O perfil global fica em `config.perfilFiscalEmpresa`. O indicador
`validadoPorContador` participa das pendencias fiscais (por exemplo, cessao
de estrutura temporaria), nao da formula monetaria. Regime, CNPJ, inscricao
municipal, municipio, UF, CNAEs, responsavel e datas sao dados cadastrais ou
administrativos. A confirmacao nao certifica a autenticidade desses dados.

O calculo existente deriva a base de itens, custos adicionais, acrescimo e
desconto. A aliquota da NF vem de `financeiro.percentualNF`; o modo de calculo
determina o bruto/liquido. Honorarios, encargos e INSS tambem usam parametros
dos itens e padroes comerciais. Nenhuma formula foi alterada.

O journal ja guarda raizes canonicas por revisao. A autoridade expoe os
snapshots do prefixo reconstruido apenas no contexto autenticado do replay.
Para cada criacao/edicao, a validacao usa a configuracao da raiz anterior
ao evento. O snapshot anterior de uma edicao segue o contexto da operacao
que o produziu. O registro atual deve continuar identico a cauda validada.
O comando e seu redutor versionado continuam vinculados a assinatura,
auditoria e recibo; nao se adiciona snapshot fiscal ou numero de versao
inventado a proposta. A validacao independente, sem capacidade do journal,
nao pode comprovar uma mudanca posterior de configuracao.

Uma proposta legada ancorada na origem comprovada e conferida contra a
configuracao dessa origem, sem afirmar qual perfil existia antes da importacao.
Perfis pre-journal sem contexto comprovavel continuam fora do escopo. O replay
nao substitui autenticacao externa contra adulteracao integral por administrador
local, nem prova a identidade de um contador.

`config.perfil_fiscal_confirmar.v1` requer permissao `configuracao`, revisao
esperada e perfil existente com flag falsa, CNPJ, regime e responsavel
preenchidos. O unico campo aceito no DTO e `validadoPorContador: true`.
O evento nativo de configuracao guarda auditoria e recibo; o redutor modifica
somente a flag da raiz. Aliquotas e bases diferentes sao exercitadas em novas
propostas, nao via um comando de configuracao geral. Alteracao de status,
escritores auxiliares, conversao e ativacao seguem bloqueados.
