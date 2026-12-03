# Reconciliacao historica AP - continuacao focal do Lote 2

Data: 2026-10-29. IndexedDB permanece inativo no aplicativo.

## Causa reproduzida

A evidenca v1 de reclassificacao guarda `estadoFinalConta`, incluindo o hash das
parcelas e os valores/timestamp daquela operacao. O comparador legado exigia que
esse retrato fosse igual a conta atual, mesmo depois de pagamentos e estornos
legitimos. O registro sintetico recusava todas as reclassificacoes AP para nao
aprovar uma cadeia que nao sabia reconciliar.

Reproducao sintetica preservada em
../_external-tests/indexeddb-cadeia-ap-20261029/repro-before.json:
reclassificacao e pagamento confirmados; repeticao devolvia
OPERACAO_REQUER_RECUPERACAO e validacao global false.
Depois: OPERACAO_JA_CONCLUIDA e validacao true, sem novos efeitos.

## Implementacao compartilhada

`reconciliarHistoricoReclassificacoesPagar` e uma funcao pura interna de
transaction-services.js, extraida literalmente para o espelho ESM. E usada tanto
pela verificacao idempotente de reclassificacao legada como pelo gate AP do
gateway sintetico. Nao executa I/O nem chama executores completos.

Primeiro exige a reconciliacao monetaria existente: contas, parcelas, pagamentos,
estornos, assinaturas, historicos e auditorias. Nao usa totais das parcelas como
uma prova independente. Confere a evidencia original de criacao e os vinculos e
identidades imutaveis. A partir das evidencias ja validadas, materializa COPIAS
dos prefixos monetarios anteriores a cada reclassificacao. Nao modifica eventos
ou saldos, nem recalcula uma regra monetaria paralela.

Compara a classificacao anterior de cada evento com seu predecessor, conserva
snapshots separados, e valida o estado final assinado contra o prefixo correto.
Reutiliza o comparador original de evidencias sobre essa vista historica. Confere
os timestamps determinados por eventos, unicidade, auditoria e o conteiner fisico
tipado da locacao. A classificacao vigente deve corresponder ao ultimo elo.

`catalogosNoInstanteReclassificacaoPagarInterno` reconcilia as provas e assinaturas
dos catalogos e materializa sua versao no instante do evento. Usa o construtor
original de snapshots AP para conferir codigo, nome, natureza, tipo, situacao e
vinculos. Uma renomeacao/inativacao posterior nao e aplicada retroativamente.
Nenhuma classificacao nova e anexada aos eventos monetarios antigos: a estrutura
persistida e as projecoes de apresentacao existentes permanecem inalteradas.

O gateway retira somente a recusa global de reclassificacoes AP. Mantem os outros
gates de dominios ainda nao integrados. A prova de criacao continua vinculante
para identidades e termos originais; sua classificacao original nao e confundida
com a classificacao vigente, que passa a ser comprovada pela cadeia inteira.
Historicos AP de reclassificacao entram na unicidade de operacoes e na verificacao
de auditorias orfas. Nenhum comando novo foi registrado.

## Testes executados

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Cadeia compartilhada, paridade legado, adulteracoes e campos futuros | 34 | 0 |
| IndexedDB real com AP reclassificada | 17 | 0 |
| Regressao focal dos oito comandos e dos gates compartilhados | 96 | 0 |
| Regressao focal de reconhecimento historico financeiro | 20 | 0 |
| Total, sem somar reexecucoes | 167 | 0 |

A regressao foi necessaria porque o gate AP e chamado nas importacoes e em todos
os commits dos oito comandos. Nao se repetiram as suites gerais, testes visuais
das abas ou POCs Desktop. Os relatos anteriores nao foram sobrescritos.

Os testes novos comparam snapshots integrais e efeitos de gravacao/publicacao do
executor legado antes/depois. Cobrem IDs 1, texto 1, 001, UUID e hifen, pagamentos
parciais/totais, multiplas reclassificacoes, estornos, conciliacao/desconsideracao,
criacao original, futuros/anexos e independencia das copias internas. Adulteracoes
em memoria e armazenamento, inclusive provas reassinadas convergentemente,
preservam raiz/referencia e efeitos anteriores ao repetir a operacao.

Em Chrome/Playwright com contexto descartavel e IndexedDB nativo: os quatro
comandos AP produzem os mesmos snapshots completos que o legado; reconhecimento
historico nao grava; duas abas produzem um commit e um conflito; rollback dos
quatro stores monetarios e integral; resposta perdida e recuperada por recibo.
O store controle permanece preservado e validado. O relogio sintetico e fixo para
comparar timestamps iguais, mas a persistencia nao e simulada no browser.

Arquivos de evidencia: ../_external-tests/indexeddb-cadeia-ap-20261029/.
Os testes de VM usam somente I/O sintetico externo, nunca o armazenamento real.
Falhas iniciais do harness foram corrigidas: igualdade de objetos de realms
diferentes e revisoes fixas dos helpers antigos. Nao se alteraram validadores
para acomodar essas falhas.

## Limites comprovados e decisao

A dependencia autorizada de reclassificacao seguida por pagamentos, estornos e
conciliacoes foi corrigida no perfil exercitado. Nao foi demonstrado novo P0/P1
nesses caminhos. O reconciliador falha fechado se faltarem provas historicas dos
catalogos, se o prefixo original nao puder ser reconstruido ou se existirem
operacoes administrativas posteriores ao evento (cancelamento, encerramento ou
alteracao de vencimento). Nao inventa o estado perdido nem tenta rollback.

Diagnostico adicional, fora da cobertura funcional aprovada: reclassificar e
depois cancelar a conta pelo executor administrativo legado ainda funciona, mas
o gate IndexedDB recusa essa base e sua repeticao historica exige recuperacao.
Reconstruir prefixos administrativos e uma dependencia separada; nao foi
implementado nem bloqueado o executor administrativo legado neste pedido.

Portanto o Lote 2 AINDA NAO esta concluido como fronteira para uma base geral.
Nao liberar importacao completa ou iniciar Lote 3 automaticamente. A proxima
dependencia financeira minima e o prefixo administrativo compartilhado; os gates
dos demais dominios continuam dependendo dos lotes futuros. O custo do replay
completo cresce com o historico; nao houve benchmark de escala. Identidade local
e FNV nao sao autenticacao nem prova criptografica contra administrador local.

## Arquivos e estado

Alterados nesta continuacao: transaction-services.js, index.html (somente cache
2.59 -> 2.60), financial-kernel-contracts.mjs, financial-command-registry.mjs e
financial-kernels.generated.mjs. Criado este documento. O espelho tem 185
declaracoes verificadas por corpos/SHA-256; hash completo:
cb99b51b5674cd2cac7fd61f5b57d87848cdb8c6e0b3e57f419702baef019608.
O espelho de catalogos de migracao nao mudou. Sintaxe e git diff --check aprovados.

HEAD/main/origin/main permanecem em 8688d827fb338a0c7582a2cbe37ea12c464cc8cb.
As 13 alteracoes rastreadas anteriores permanecem presentes; apenas os dois
arquivos rastreados citados receberam esta correcao. Modulos novos e testes
continuam fora do index Git. Nenhum dado real, migracao, Desktop, permissao ou
sincronizador foi alterado. Orcamentos, reservas e 7A continuam bloqueados.
Sem git add, commit, push ou publicacao. dq e os nove patches nao foram abertos.
