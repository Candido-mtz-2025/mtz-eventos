# Lote 1: fronteira inativa, codec e identidade

## Estado e escopo

Nenhum modulo deste lote e carregado por index.html. Nenhum escritor, executor,
cache, estado global, armazenamento legado ou contrato remoto foi alterado.
Orcamentos, novas reservas pelo atalho legado e aprovacoes 7A continuam bloqueados.
Nao ha ativacao de producao nesta API. O unico modo executavel e ensaio sintetico,
em banco com prefixo mtz-idb-fundacao-lote1-teste-.

## Arquivos

- assets/js/core/legacy-state-codec.mjs: decodificacao estrita, snapshot privado,
  canonizacao, verificacoes estruturais/de unicidade e fronteira GLOBAL.
- assets/js/core/command-gateway.mjs: contratos assincronos, tokens privados e
  delegacao para a autoridade; nao possui publicador, sync ou fallback.
- assets/js/core/indexeddb-authority.mjs: formato 2 opt-in com store controle.
  O formato 1 da fundacao permanece disponivel e nao sofre migracao automatica.

## Contratos

O bootstrap confiavel fornece identidadeBaseTexto (JSON primitivo com baseId,
epocaAutoridade e protocolo:1), validadores de dominio versionados, comandos
puros e autorizacao. Essa configuracao NAO e um DTO da interface.

criarCodecLegado({validadores}) oferece:

- preparar(textoOriginal): aceita somente string JSON. Retorna snapshot interno
  profundamente congelado e marcado em WeakMap; nunca percorre objetos externos.
- serializar(snapshot): aceita somente tokens deste codec, devolve textoOriginal,
  textoCanonicoOrigem e snapshotTexto. O original e mantido exatamente, incluindo
  espacos. JSON nao representa referencias compartilhadas, ciclos ou propriedades
  nao enumeraveis: objetos JS arbitrarios nao sao uma entrada alternativa.
- validarTexto(texto): estrutura + identidade + TODOS os validadores de dominio.

Chaves JSON duplicadas, inclusive escapadas, numeros inteiros inseguros, -0,
profundidade excessiva e colecoes essenciais ausentes sao recusados. Propriedades
proprias __proto__ e constructor, IDs tipados, anexos e campos futuros sao
preservados. Nao se infere vinculo por nome. Apenas catalogos/encargos ausentes
sao preenchidos com arrays vazios; nao ha normalizacao financeira automatica.

Registro global obrigatorio: receber, pagar, classificacoes, conciliacoes,
conversoes, operacional e encargos. Cada callback sincrono recebe texto JSON,
deve ser puro e retornar exatamente true. Ausencia, Promise, excecao ou rejeicao
bloqueiam o candidato. A validacao roda novamente no replay e no novo candidato.

IMPORTANTE: este lote cria a fronteira global, NAO substitui os validadores reais
por regras estruturais. Os validadores completos estao internos aos executores
legados. Sua extracao/reutilizacao pertence ao Lote 2. Nenhum registro real de
validadores foi ligado ao gateway neste lote. O ensaio usa validadores sinteticos,
que nao comprovam homologacao das cinco evidencias financeiras reais. Sem o
registro real completo, a importacao fica fechada por
VALIDACAO_GLOBAL_INDISPONIVEL. Registros ambiguos/financeiramente incomprovaveis
devem exigir recuperacao, nao correcao automatica.

criarGatewayComandos(configuracao) oferece:

- validarLegado(texto): prepara snapshot, sem banco/publicacao.
- prepararImportacao(operacaoId, textoOriginal): inicializacao EXPLICITA somente
  em ensaio; prepara o snapshot uma vez, nao captura a memoria da UI no commit.
- prepararComando(operacaoId, tipoVersionado, revisaoEsperada, dadosTexto): DTO
  primitivo validado pelo registro de comandos. Snapshot completo nao e comando
  generico. O redutor recebe somente a raiz autoritativa da transacao.
- executar(token), recuperarResultado(token), ler(): Promises. Resultado tem
  identidadeBaseTexto, codigo, revisaoAtual/recibo quando aplicavel, e
  publicado:false. Nao existe evento de sucesso antes de transaction.oncomplete.

Resultados incluem GATEWAY_INATIVO, VALIDACAO_GLOBAL_INDISPONIVEL,
COMMIT_CONFIRMADO, CONFLITO_REVISAO, CONFLITO_OPERACAO_ID,
OPERACAO_JA_CONCLUIDA e OPERACAO_REQUER_RECUPERACAO. Uma confirmacao cujo retorno
foi perdido e consultavel com o mesmo DTO canonico, operacaoId e revisao original;
apos recarga, emitir novo token para esse mesmo DTO, nao regenerar seus dados.
Nao ha rollback de um commit confirmado por erro posterior de interface.

## Identidade e continuidade

Formato 2: controle, raiz, historico, auditoria e recibo da inicializacao sao
gravados na MESMA transacao readwrite com durability strict. controle contem
chave:base e identidadeBaseTexto canonico. A identidade tambem integra a assinatura
de cada comando e e reconciliada na cadeia ANTES da idempotencia. Todas as lojas
sao lidas na mesma transacao. Revisao e verificada contra a raiz autoritativa.

Identidade/epoca divergente, controle ausente/extra/adulterado ou cadeia divergente
exigem recuperacao, inclusive se os snapshots de memoria e disco coincidirem.
Um banco formato 1 existente NAO e atualizado para formato 2: upgrade e abortado.
Uma autoridade antiga formato 1 nao abre formato 2. Nao ha downgrade nem restore
por cima de banco futuro. A identidade e fornecida pelo bootstrap aprovado,
nao e autenticacao nem prova contra administrador local.

Isto identifica um banco inicializado; NAO prova continuidade depois da exclusao
de todo o banco/perfil. Manifesto duravel externo, preservacao do JSON original
com hash/manifesto, backup do envelope inteiro e protocolo de ativacao/restore
permanecem dependencias dos lotes futuros. Nao alegar migracao de producao concluida.
O texto original e devolvido pelo codec para futura preservacao externa; nao e
arquivado automaticamente por este lote.

## Corte futuro (somente contratos negativos)

permitirEscritorLegado(), permitirSnapshotRemoto() e permitirPublicacao() retornam
false. Nao sao locks instalados em salvarLocal nem interceptam clientes antigos.
Nenhuma API ativa producao. Nao ha armazenamento substituto automatico.

Antes da ativacao: migrar TODOS os escritores, porta privada/monotonica de
publicacao por identidade+epoca+revisao, exportacao original verificavel,
manifesto/build coerente, preservacao de recibos/auditoria, manutencao da fonte,
e fencing remoto comprovado. IndexedDB coordena transacoes da mesma origem/perfil,
nao maquinas diferentes. BroadcastChannel, flags ou controle de cache nao impedem
um build antigo ja aberto de gravar localStorage ou enviar POSTs antigos.

Nao carregar modulo isoladamente em uma aba real para tentar habilitar gravacoes.
Nao usar a transacionalidade local como justificativa para desbloquear 7A.

## Evidencias e proximo lote

Harness externo: ../_external-tests/indexeddb-lote1-20261029/.
55 verificacoes novas em Chrome/Playwright (48 focais e 7 adversariais), incluindo duas abas reais, falhas de
I/O e rollback, identidade, dados futuros, hostis sem traps e ausencia de fallback.
A primeira comparacao do harness confundia ordem de chaves com perda de campos;
foi corrigida para igualdade estrutural, mantendo tipos e ordem de arrays.
A instrumentacao de falhas nativas tambem foi corrigida para preservar o receiver
do IDBDatabase. O run final e sem erros de pagina.

41 regressoes da fundacao executadas por necessidade: formato/lojas/assinaturas e
replay compartilhados foram alterados. Todas aprovadas. Nao se reexecutaram suites
financeiras extensas nem visuais das abas, que nao receberam alteracao.

Avancar apenas ao Lote 2 INATIVO, com autorizacao, para extrair os nucleos reais
e comparar integralmente candidatos, assinaturas e evidencias com os executores
aprovados. Ativacao, importacao real, backups ativos e sincronizacao NAO liberados.
