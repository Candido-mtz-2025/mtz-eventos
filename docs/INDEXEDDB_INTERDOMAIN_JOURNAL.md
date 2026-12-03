# Journal entre dominios: ensaio inativo do Lote 4

Continuacao: [INDEXEDDB_CLIENTES_TIPOS.md](INDEXEDDB_CLIENTES_TIPOS.md) documenta
os seis comandos cadastrais adicionais e a prova privada de Tipos. O registro
atual tem 23 comandos. O contrato inicial e suas evidencias abaixo foram
preservados como documentacao da etapa anterior.

## Contrato implementado

Os stores `raiz`, `historico`, `auditoria`, `recibos` e `controle` continuam os
mesmos. Nao houve mudanca de esquema, novo journal, migracao de registros ou
reescrita de raizes anteriores. Os registros persistidos mantiveram suas chaves.

A autoridade emite capacidades efemeras em WeakMap durante o replay. O contexto
contem comando, dominio do registro confiavel, ator, assinatura canonica,
revisoes anterior/posterior, dados do comando, raiz anterior e prefixo ja
verificado. A fase de validacao tambem vincula a raiz posterior exata. O dominio
e derivado do tipo versionado no registro de comandos, nao de um campo da UI.

Cada evento persistido ja contem a raiz posterior; a raiz anterior e o snapshot
do predecessor, sem duplicar historico. Referencias tipadas estao no comando
canonico e nas evidencias produzidas pelos construtores. Auditoria e recibo
sao reconciliados antes da reconstrucao do evento durante leitura/repeticao.

O registro fechado reexecuta o construtor concreto sobre a raiz anterior e
compara o candidato INTEIRO. Nao aceita uma mudanca porque o nome do comando ou
o dominio parecem validos. A materializacao/capacidade de Estoque e novamente
validada; a prova privada resultante permite executar os mesmos gates
financeiros e de Transporte sobre a raiz completa, sem remover colecoes.

As capacidades nao saem nos resultados, nao podem ser fabricadas em JSON, nao
sao recibos e nao sao persistidas. Sao capacidades de bootstrap confiavel, nao
autenticacao comercial contra administrador local ou JavaScript comprometido.

O journal nativo e a unica sequencia persistida. A sequencia/predecessor dos
eventos de Estoque e derivada dos comandos operacionais no prefixo nativo, sem
contar os eventos de outros dominios como reservas. Histories e fingerprints
originais continuam sendo verificados nos estados em que foram produzidos.
Nao se reaplica o cadastro atual a uma raiz passada.

## Perfil efetivamente registrado

`criarGatewayInterdominiosDeEnsaio` requer nome de banco sintetico dedicado,
identidade/epoca de ensaio, data fixa de referencia e origem completa validada
`sem_reserva_v2`, sem eventos operacionais anteriores no ledger importado.
Nao aceita importacao arbitraria. Nenhum index ou modulo de aba o importa.

Nesse registro existem 17 comandos:

- Os oito comandos financeiros existentes, sem outras formulas.
- Os quatro comandos de Transporte existentes.
- Reserva v2, ajuste de itens, devolucao e cancelamento existentes.
- Somente `cliente.cadastrar.v1`, como menor comando cadastral concreto.

O cadastro recebe identidade planejada unica e campos editaveis primitivos.
Nao recebe registro pronto, assinatura, saldo ou snapshot financeiro. Montagem,
normalizacao e duplicidade usam 11 declaracoes extraidas das fontes reais de
Clientes/Utils, verificaveis por SHA-256. O formulario legado utiliza a mesma
funcao pura de montagem. A lista autoritativa e explicita na deduplicacao.

O cliente criado e identico ao cadastro legado para os mesmos campos e ID.
As diferencas de protocolo sao intencionais: a identidade planejada substitui
Date.now e recebe verificacao de colisao; timestamp/ultimaEdicao e evidencia de
criacao sao adicionados atomicamente ao candidato. Nao ha render/sync/LS no
planejador. Clientes preexistentes, snapshots financeiros e campos futuros da
raiz nao sao normalizados novamente.

Edicao/exclusao de Clientes, todos os comandos de Tipos e Propostas, revisoes,
anexos e conversoes continuam indisponiveis. Os gates para Tipos/Propostas nao
vazios NAO foram removidos. Tais alteracoes sem eventos reconhecidos sao
recusadas, nao certificadas como funcionalidades do Lote 4.

As factories anteriores continuam com seus perfis fechados. Esta composicao
nao ativa os 17 comandos nas abas e nao e upgrade automatico de bancos de
ensaios anteriores. Checkpoints v1 e historicos operacionais sem continuidade
nao sao novas origens suportadas por esta factory.

## Evidencias e revisao dirigida

Ensaios novos: `_external-tests/indexeddb-interdomain-20261103`.

- `node.cjs`: equivalencia do formulario antigo/atual e do candidato completo,
  duplicidade, entradas hostis com zero traps e rejeicao de snapshots da UI.
- `browser.cjs`: IndexedDB real e duas abas; reserva -> cliente -> devolucao;
  cliente -> reserva; tipos de ID distintos; oito operacoes financeiras
  intercaladas com Estoque; quatro de Transporte; alteracoes sem evento;
  assinatura adulterada em historico/auditoria/recibo; rollback, permissao e
  recuperacao. Comparacao financeira e de estados completos, nao so totais.
- `regression.cjs foundation`: regressao diretamente justificada pela mudanca
  no replay central, incluindo o formato antigo de quatro stores.
- `regression.cjs mixed`: regressao dos perfis operacionais anteriores e da
  protecao de composicao mista. Saidas novas, evidencias antigas preservadas.
- `build.cjs --check`: 11 declaracoes de Clientes/Utils identicas as fontes,
  SHA-256 do modulo b7949d661a09f66191362bdf9bd81482fba0e22206525ef03fbe0bbb361ec0e3.

Fixtures iniciais com timestamps empatados e referencia incorreta de conciliacao
AP foram corrigidas somente nos ensaios; as recusas correspondentes foram
preservadas como evidencia. Nenhuma validacao financeira foi reduzida.

Resultado final: 106 verificacoes aprovadas, zero reprovadas (15 de equivalencia
e fronteiras puras, 27 do novo journal em navegador, 41 da autoridade e 23 da
regressao operacional). `node --check` dos oito JavaScripts alterados/criados,
verificacao do artefato gerado e `git diff --check` aprovados. A revisao dirigida
nao identificou novo P0/P1/P2 comprovado neste perfil. Isto nao certifica as
funcionalidades cadastrais ainda nao implementadas nem a ativacao geral.

## Limites e proxima continuacao

Ainda nao e conclusao do Lote 4 nem autorizacao de ativacao. Tipos e Propostas
precisam de comandos concretos, validadores de vinculos e equivalencia propria
antes de ampliar o perfil. Exclusao de clientes referenciados nao foi criada.
Importacao geral, corte dos escritores legados, sincronizacao e migracoes reais
continuam pendentes. Orcamentos, reservas legadas e 7A nao foram desbloqueados.

O replay integral guarda snapshots completos e tem custo crescente; nao houve
benchmark de bases grandes nem garantia de desempenho comercial. Identidade e
permissao do ator continuam fornecidas por bootstrap de ensaio, nao por backend
autoritativo. Nao e segregacao de aprovacao verificavel para a 7A.

Cache do unico script classico alterado: Clientes 2.3. Domain Services 12.16,
Transaction Services 2.66 e Estoque 2.10 permanecem iguais. Modulos ESM continuam
fora do index. Sem publicacao, integracao de abas ou dados reais.
