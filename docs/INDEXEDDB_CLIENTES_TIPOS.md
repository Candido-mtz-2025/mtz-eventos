# Lote 4 inativo: Clientes e Tipos

## Registro fechado

O registro interdominios tem 23 comandos. Aos 17 anteriores foram adicionados:

| Comando | Contrato |
| --- | --- |
| cliente.editar.v1 | clienteReferencia e campos editaveis do formulario real |
| cliente.excluir.v1 | clienteReferencia; apenas cadastro sem vinculos externos |
| tipo.cadastrar.v1 | id planejado unico; campos nome/desc |
| tipo.editar.v1 | tipoReferencia; campos nome/desc |
| tipo.excluir.v1 | tipoReferencia; somente catalogo sem uso |
| tipo.garantir_geral.v1 | id planejado; cria Geral somente se estiver ausente |

cliente.cadastrar.v1 permanece disponivel. Nenhuma aba, botao ou escritor legado
foi conectado ao IndexedDB. Orcamentos, reservas legadas e 7A nao foram liberados.
Nenhum dado real foi importado ou alterado.

O protocolo continua sendo o journal nativo ja existente: revisao esperada,
identidade/epoca, assinatura do comando, replay do construtor concreto e
comparacao das raizes completas. Sem lojas adicionais ou recibos retroativos.
Nenhuma publicacao ou sucesso visual anterior ao transaction.oncomplete.

## Regras e preservacao

- Identidade e referencia sao exatas e unicas. Numero 1 e texto 1/001 nao sao
  associados. Normalizacao de nomes serve somente a duplicidade de cadastro,
  nao a vinculos. A funcao real normalizarNomeTipo e extraida por AST e SHA-256.
- Cliente editado reutiliza montagem e duplicidade da mesma fonte do formulario.
  Campos desconhecidos sao mantidos, inclusive os campos fiscais futuros. Esta
  preservacao fiscal e deliberadamente mais forte que o Object.assign legado,
  que substitui o subobjeto dadosFiscais inteiro.
- Tipos editados preservam os campos futuros e a identidade. Nao foi criada
  inativacao porque esse nao e o comportamento existente do modulo Tipos.
- Exclusoes fisicas existem somente para cadastros sem vinculos externos
  conhecidos. A auditoria guarda snapshots anterior/posterior, responsavel,
  assinatura, operacao e data. Recibos e raizes anteriores nao sao removidos.
- Vinculos tipados e IDs de cliente/locador/tipo, snapshots e referencias em
  historicos externos sao procurados por campos conhecidos, nunca por nome,
  descricao ou coincidencia monetaria. Referencia invalida ou ambigua bloqueia.
  Referencias cadastrais novas/futuras dependem de contrato de dominio proprio;
  isso nao constitui validacao de toda futura extensao desconhecida do modelo.
- Identidades anteriormente usadas por estes comandos nao podem ser recicladas
  apos exclusao. Isso evita que um historico passe a identificar outra entidade.
- A validacao cadastral reconstrui a cadeia a partir da ancora imutavel e dos
  eventos, em vez de comparar a criacao antiga com o cadastro atual. Edicoes
  legitimas nao invalidam suas proprias criacoes, e exclusao nao apaga provas.

O cliente referenciado por locacao/financeiro pode ser editado sem mudar aqueles
registros ou seus snapshots. Sua exclusao e recusada. Tipo referenciado por
equipamento nao pode ser excluido, mas pode ser renomeado sem alterar o tipoId.

## Geral e escritores indiretos

Escritores reais continuam inventariados em INDEXEDDB_LOTE4.md:

- modules/clientes.js: salvarLocador e salvarEdicaoLocador;
- modules/tipos.js: salvarTipo e salvarEdicaoTipo;
- modules/shared-actions.js: exclusoes dos dois cadastros;
- modules/estoque.js: obterOuCriarTipoGeral e resolverTipoSelecionado;
- render/cadastros.js: updateSelects tambem cria Geral;
- modules/importacao.js: garantirCategoriaGeral, definirOuCriarCategoria e lote
  de equipamentos; persistencia acontece junto com outros dominios;
- conversao de proposta pode criar cliente junto com locacao e transportes;
- backup/sincronizacao/recuperacao ainda sao escritores da raiz legada.

A nova criacao de Geral e explicita. O registro produzido e identico ao helper
legado para o mesmo ID. Se Geral ja existir, uma nova operacao e recusada sem
escrita; o fluxo futuro deve ler o catalogo existente, nao criar outra revisao
para simular uma operacao historica inexistente. A repeticao com o mesmo opId
recupera seu recibo normalmente. Geral ambiguo/duplicado nao e escolhido pelo
primeiro nome encontrado. Nao ha associacao automatica de pecas por nome.

Os atalhos legados nao foram migrados nem desbloqueados nesta etapa. A criacao
durante importacao ou conversao permanece dependente do comando completo do
respectivo dominio; nao pode fazer uma gravacao paralela fora do journal.

## Composicao financeira

O gate financeiro ainda recusa Tipos nao vazios sem uma capacidade privada
especifica para a raiz exata. A capacidade verifica catalogo completo, nomes/IDs
unicos e integridade dos vinculos. Um booleano, prova antiga de Estoque ou prova
de outra raiz nao serve. A validacao monetaria, de snapshots, Estoque e
Transporte continua sendo executada, sem sanitizar ou ignorar colecoes.

As factories anteriores mantem seus perfis fechados. Somente o registro
interdominios pode aceitar catalogo inicial sintetico comprovado ou Tipos
produzidos pelos novos comandos. Nao se trata de importador geral ou permissao
para aceitar Propostas nao validadas.

O primeiro cadastro tambem funciona numa base sintetica vazia de equipamentos,
locacoes, devolucoes e movimentos. Essa excecao e restrita a prova cadastral;
nao permite tratar uma locacao sem estoque comprovado como raiz operacional
integra e nao altera a prova standalone anterior de Estoque.

## Equivalencia e testes

Diretorio novo: `_external-tests/indexeddb-clients-types-20261103`.

- node.cjs: compara candidatos COMPLETOS com os fluxos reais de cadastro,
  edicao e exclusao para IDs tipados, em seus perfis legados representaveis.
  Somente metadados/auditoria do protocolo sao tratados como diferencas
  declaradas; nao se chama de equivalencia a reproducao da igualdade frouxa
  existente na exclusao legada de Tipos. Veto a orfaos e preservacao fiscal futura
  sao protecoes adicionais explicitamente testadas.
- browser.cjs: IndexedDB real, CRUD, cadeia imutavel, duas abas editando o mesmo
  cliente, recuperacao depois de reabrir, rollback dos quatro stores mutaveis
  com controle preservado, idempotencia apos exclusao, Geral e recusas de vinculo.
  Historico, assinatura e raiz adulterados sao bloqueados antes de sucesso.
- regression.cjs: ensaios focais dos 17 comandos anteriores e protecao de
  composicao mista. Somente os adaptadores externos atualizam a whitelist HTTP
  para servir os novos modulos e a contagem de comandos; evidencias antigas
  permanecem intactas. Nao ha mock de persistencia na execucao IndexedDB.
- build.cjs --check: funcao real de Tipos verificada por SHA-256
  20769543378a5c1a127eb3fa9812b00617a59702730e7d73f14b48ec1b7ade14.

Os testes de vinculo com Propostas sao focais dos planejadores: comprovam veto
a exclusao e preservacao da proposta, NAO aprovam importacao ou publicacao de
bases com Propostas no registro global atual.

Resultado final: 97 verificacoes aprovadas, zero reprovadas: 21 puras e de
equivalencia, 26 com IndexedDB real, 27 de regressao interdominios e 23 de
regressao operacional. Artefato gerado, node --check dos cinco modulos
alterados/criados e git diff --check aprovados. A revisao adversarial dirigida
nao encontrou novo P0/P1/P2 comprovado no perfil implementado; nao constitui
auditoria geral nem certificacao de dominios ainda bloqueados.

## Proxima dependencia: Orcamentos

Clientes e Tipos estao prontos para continuacao do Lote 4 apenas nos perfis
comprovados. O salvamento de Propostas, anexos, revisoes, status, duplicacao e
conversoes continuam indisponiveis no registro e bloqueados quando aplicavel
na interface legada. Para registrar salvar proposta:

1. Extrair o calculo/normalizacao comercial existente com configuracao, ator e
   data explicitos, sem criar outra formula ou aceitar totais finais da UI.
2. Construir o candidato completo com referencias de cliente/itens, anexos,
   revisoes, status e campos futuros preservados; comparar ao fluxo legado.
3. Validar o dominio Propostas e somente entao ampliar o gate fechado para uma
   prova privada daquele dominio. A prova de Tipos nao concede essa permissao.
4. Registrar os demais escritores e conversoes apenas quando seus dominios e
   efeitos completos estiverem validados. Nao e necessario outro journal.

Continuam pendentes ativacao, corte dos escritores legados, importacao real,
sincronizacao remota e identidade comercial verificavel. 7A permanece bloqueada.
Nao houve alteracao de caches: Clientes 2.3, Tipos 2.1, Domain Services 12.16,
Transaction Services 2.66 e Estoque 2.10. Os arquivos alterados sao ESM inativos,
fora do index, servidos com no-store nos ensaios.
