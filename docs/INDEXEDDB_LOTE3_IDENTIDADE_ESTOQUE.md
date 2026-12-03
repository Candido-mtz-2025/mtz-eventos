# Lote 3: contratos inativos de identidade de Estoque

Data: 2026-10-30. Base HEAD/main/origin/main:
`8688d827fb338a0c7582a2cbe37ea12c464cc8cb`.

## Resultado e limites

Implementada a dependencia de representacao tipada e planejamento puro de
identidade. NAO foram registrados comandos de reserva, devolucao, cancelamento
ou conversao. Nenhuma aba utiliza os novos contratos. Lote 3 continua parcial.

O P1 do snapshot v1 foi reproduzido: numero 1 e texto "1" resultam em um grupo.
O contrato v2 produz dois grupos com referencias diferentes. O codigo legado
nao foi alterado nem seus escritores desbloqueados. Historicos sem prova nao
sao convertidos automaticamente. Nao ha importacao real nem corte de autoridade.

## Diagnostico: onde o tipo pode ser perdido

| Fluxo / fonte | Transformacao e consequencia |
| --- | --- |
| core/domain-services.js: criarSnapshotReservaLocacao, aproximadamente 287 | pecaId convertido para texto e chave peca:<texto>; agrega equipamentos distintos |
| core/transaction-services.js: criarSnapshotReservaInterno, aproximadamente 431 | Repete snapshot v1 e agrega por texto; usado na conferencia da devolucao |
| core/migrations.js: snapshot de reserva, aproximadamente 400 | Persiste agrupamento textual; migracao nao pode recuperar tipo ja descartado |
| domain-services: consultarDisponibilidadeItemPeriodo, aproximadamente 553 | Resolucao de pecas, itens e exclusao da locacao por texto |
| domain-services: possuiDevolucaoTotalComprovadaLocacao, aproximadamente 460 | Uma devolucao total pode ser atribuida a outra locacao de ID textualmente igual |
| domain-services: normalizarMovimentacaoEstoque, aproximadamente 2372 | Normaliza movimento.id, pecaId e locacaoId como texto; excecao parcial para edicao de estoque nao corrige todos os vinculos |
| domain-services: gerarChaveMovimentacao / obterChaveItemReservaEstoque | Concatenacao de campos e lowercase perdem tipo, caixa e limites entre partes |
| domain-services: obterLocacaoParaReserva / reservarEstoqueLocacao | Procura locacao e peca por igualdade textual |
| transaction-services: chaveMovimentacao, aproximadamente 718 | Locacao e codificada com tipo, mas pecaId e concatenado cru; chave sozinha nao comprova identidade do equipamento |
| transaction-services: devolucao, aproximadamente 1663-1859 | Contratos de movimentos e comparacao de snapshots v1 precisam de versao tipada conjunta |
| modules/devolucoes.js, aproximadamente 301 | DTO de pecaId convertido para String antes do executor |
| modules/locacoes.js: sessao de edicao, aproximadamente 49, 697, 873 | Resolucao/armazenamento da identidade da sessao como texto; dependente antes de habilitar ajuste novo |
| modules/locacoes.js, aproximadamente 1881, 2951, 3097 | Criacao de item, movimentos de liberacao e consultas auxiliares usam IDs textuais |
| core/migrations.js: movimentacoes, aproximadamente 1039-1043 | Persistencia historica pode ja conter apenas texto de ambos os vinculos |
| conversao proposta/locacao | Resolver proposta exatamente nao recupera automaticamente o tipo perdido pelo snapshot/movimento operacional posterior |

Nao se usa igualdade de nome, primeiro resultado ou catalogo atual como prova
do tipo original. Um JSON anterior preservado pode conter tipos que a migracao
descartou; seu uso exige validar origem, continuidade e cadeia, nao simplesmente
copiar uma referencia enviada pelo navegador.

## Arquivos novos

- `assets/js/core/operational-stock-identity.mjs`: contratos e validadores puros.
- `assets/js/core/operational-stock-history.generated.mjs`: 16 declaracoes exatas
  do Transaction Services, extraidas por AST, sem modificar os corpos originais.
- Este documento; adendo no relatorio anterior do Lote 3.

Nenhum arquivo JavaScript existente foi alterado nesta continuacao. Nao ha
atualizacao de cache: os modulos novos nao sao carregados no index. Transaction
Services permanece 2.62. O Financeiro nao foi modificado; suas 187 declaracoes
continuam verificadas pelo mesmo SHA-256.

## Contratos v2

Somente texto JSON primitivo entra nos planejadores. Objetos externos, inclusive
Proxy transparente/revogado ou objeto com getters, nao sao percorridos. O codec
estrito rejeita chaves JSON duplicadas e numeros inseguros. Objetos retornados
sao congelados; os contratos sao serializados, sem compartilhar referencias.

`criarReferenciaEstoque(tipo,id)` codifica uma tupla [typeof id,id] com dominio.
Nao altera caixa nem transforma numero em texto. Aceita IDs numericos seguros
(exceto -0) e textos nao vazios sem controles, com limite explicito de tamanho.
Dominios: peca, locacao, proposta, movimento e reserva. Item usa tupla de locacao
tipada e itemId estavel, sem gerar ou corrigir IDs antigos automaticamente.

Snapshot v2: identidade da locacao/reserva/proposta, periodo e grupos por
pecaReferencia, mantendo pecaId original, quantidades e identidades dos itens.
Vinculo de movimento v2: origem tipada completa, item, tipo, quantidade,
operacao, ator e timestamp; chave codificada como uma tupla, sem separadores
ambiguos ou lowercase. IDs, referencias e chaves sao reconstruidos, nao aceitos
prontos no DTO. A chave e confrontada com as ja existentes.

APIs:
- `construirIdentidadeReservaV2Texto` e `validarIdentidadeReservaV2Texto`.
- `planejarIdentidadeMovimentoTexto` e `validarVinculoMovimentoV2Texto`.
- `classificarReservaHistoricaTexto`.
- `planejarDisponibilidadeEstoqueTexto`.

Planejar identidade de devolucao, retirada ou liberacao NAO executa tais
operacoes. Os retornos indicam `comandoDisponivel:false` e nao contem candidato
financeiro ou confirmacao de commit. O snapshot da raiz deve vir da autoridade
dentro da transacao; uma chamada de leitura com texto fornecido pela UI nao o
transforma em fonte autoritativa.

Disponibilidade reutiliza a projecao tipada e as formulas extraidas do legado.
Considera todos os itens do alvo para impedir validacao isolada de uma linha
quando o total do mesmo equipamento excede a capacidade. Estados cancelados,
devolvidos ou encerrados nao geram plano de nova reserva. Listas antigas de
devolucoes e movimentos continuam bloqueadas nessa preparacao ate reconciliacao
causal completa. Nao sao ignoradas para aparentar disponibilidade.

## Compatibilidade historica conservadora

Tres resultados: identidade recuperavel, identidade ambigua ou inconsistente.
Um v2 valido pode ser conferido contra os itens exatos atuais, sem migracao.

Para v1, a classificacao recuperavel exige um subconjunto estreito demonstravel:

1. Snapshot v1 canonico compativel com os campos conhecidos e itens preservados.
2. Ultimo ajuste com controle de revisao, historico no conteiner correto e
   auditoria unica da mesma locacao tipada, operacao, assinatura, usuario e data.
3. Provas de recuperacao em historico/auditoria iguais, com os quatro fingerprints
   no formato original, e fingerprints posteriores conferidos contra a raiz e
   a locacao completas usando a implementacao original.
4. Lista exata de movimentos, chaves sem duplicidade, origem/status/revisoes
   coerentes e referencia bruta tipada do equipamento igual a do item ancorado.
5. Cada item do snapshot com uma ancora de movimento; saldos antes/depois e
   quantidades coerentes. Nenhuma escolha por valor monetario ou nome.

Essa prova demonstra a identidade registrada naquele checkpoint, nao o tipo de
um registro anterior ja destruido por normalizacao. Eventos posteriores sem
reconstrucao deixam a prova insuficiente. Campos futuros da raiz entram no
fingerprint; o snapshot original completo e preservado no resultado. Nenhum
registro, evidencia ou historico e reescrito para passar na validacao.

FNV e o mecanismo legado de consistencia, NAO assinatura criptografica ou prova
contra adulteracao deliberada por quem pode reescrever toda a base e recalcular
hashes. A classificacao nao e autorizacao de importacao ou validacao causal
completa de toda a historia: `migracaoAutorizada:false`. A futura ativacao deve
reconciliar predecessores e todos os eventos, incluindo checkpoints antigos.

Ambiguidade, ausencia, duplicidade ou contradicao retornam
`OPERACAO_REQUER_RECUPERACAO`, sem escrita ou publicacao. Referencia e conteudo
da raiz passada aos componentes permanecem intactos.

## Testes realmente executados

Evidencias novas fora do Git:
`../_external-tests/indexeddb-stock-identity-20261030`.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Contratos, historicos, entradas hostis e revisao dirigida | 39 | 0 |
| Chromium/Playwright com IndexedDB nativo | 14 | 0 |
| Regressao focal de Transporte/dominio/vinculos | 16 | 0 |
| Regressao focal de Transporte/Financeiro com IndexedDB real | 21 | 0 |
| Total | 90 | 0 |

Os relatorios de regressao foram gravados em NOVOS arquivos; as evidencias
anteriores nao foram sobrescritas. Nao se somam execucoes intermediarias.

IDs 1, "1", "001", UUID e hifen, caixa e delimitadores, snapshots distintos,
propostas contraditorias, chaves conflitantes, devolucao parcial/total no plano
de identidade, checkpoint recuperavel/ambiguo/adulterado, listas divergentes,
saldos incoerentes e campos futuros foram exercitados.

Os 13 traps monitorados (get, set, has, getPrototypeOf, setPrototypeOf, ownKeys,
getOwnPropertyDescriptor, defineProperty, deleteProperty, preventExtensions,
isExtensible, apply, construct) ficaram individualmente em ZERO. Getters,
setters, toString e valueOf tambem ZERO.

O ensaio concorrente usa SOMENTE um redutor no harness externo, que chama os
contratos dentro da autoridade existente; NAO registra reserva no aplicativo.
Duas abas com mesma revisao produzem um commit e um conflito; tentar a segunda
alocacao na revisao atual falha por capacidade insuficiente. A mesma operacao
em duas abas produz um commit e uma repeticao, sem duplicacao. Rollback de
raiz/historico/auditoria/recibos, retorno apos oncomplete, recuperacao por nova
instancia, recarga e rejeicao de adulteracao igual na raiz/ultimo snapshot
historico tambem foram confirmados. Nao ha estado publicado pelo modulo.

Isso NAO comprova reserva, cancelamento ou devolucao operacional integrais:
essas operacoes continuam indisponiveis e seus efeitos completos ainda exigem
construtores e validadores compartilhados, nao o redutor simplificado de ensaio.
As regresssoes de Transporte mantiveram os quatro comandos e sua coexistencia
com pagamento e recebimento. Nao houve teste visual de aba pois nenhuma mudou.

`node --check`, `git diff --check` e verificacao de extracao SHA-256 aprovados.
Hash do conjunto gerado: `e6b7d349c54e23271d4dc6c40d1b153cfe50b489a8a21b840632abb434181da6`.
Hash do contrato: `df14c5cb797e3af8e830521b581929882d6e551901b96f24fb2bffe0a269fa3c`.

## Proxima dependencia e riscos

Nenhum novo P0/P1 comprovado no escopo dos contratos inativos testados. O P1
legado nao e declarado eliminado do aplicativo: os consumidores antigos ainda
usam v1 e os bloqueios existentes foram mantidos.

Proximo trabalho DENTRO do Lote 3: construir candidatos completos de reserva,
liberacao e devolucao, reconciliando ledger causal v2 com contadores, status,
historicos e auditoria, e demonstrar paridade integral. Resolver checkpoints
antigos e transicoes v1/v2 antes de importar historias completas. Depois validar
cancelamento/edicao e conversao com dominios de cliente/proposta. Nao iniciar
Lote 4 e nao desbloquear qualquer botao a partir deste documento.

Git: branch main, sincronizada com origin/main na base acima. Permanecem os
13 arquivos rastreados modificados ANTERIORES; nenhum foi alterado nesta
continuacao. Diff rastreado acumulado: 1867 insercoes e 1055 exclusoes. Modulos
novos e documentos continuam nao rastreados, junto dos trabalhos preservados.
Nao houve git add, commit, push, ativacao, migracao real ou publicacao. Desktop,
POCs, 7A, dq, patches e dados reais nao foram acessados ou modificados.
