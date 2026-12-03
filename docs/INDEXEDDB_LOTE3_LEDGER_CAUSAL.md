# Lote 3: ledger causal v2 e extracao da devolucao

Data: 2026-10-30. Infraestrutura INATIVA. Aplicativo, dados reais e escritores
legados nao foram alterados. Lote 3 permanece incompleto; nao iniciar Lote 4.

## Entrega efetiva

`operational-stock-ledger.mjs` reconcilia cadeias NOVAS sinteticas desde uma
base operacional vazia demonstravel, com IDs tipados e campos futuros intactos.
Mantem sequencia global, predecessor de evento, predecessor por movimento,
assinatura canonica completa, intencao e estados anteriores/posteriores. Cada
passo e reconstruido; igualdade de totais finais nao basta.

Operacoes no ledger: reserva, liberacao, cancelamento e devolucao parcial/total,
incluindo avaria do retorno. Quantidades e disponibilidade vem da base e da
cadeia reconstruida. A consulta de capacidade reutiliza os leitores existentes,
com projecao tipada privada das reservas vigentes e dos danos registrados.
Periodos diferentes preservam as regras de sobreposicao do leitor original.
Saldo de reserva zero apos liberacao parcial e retorno NAO e tratado como prova
de devolucao integral da obrigacao original.

O ledger nao altera locacao.status, caches, financeiro, historicos antigos ou
colecoes do aplicativo. Sua fase descreve o compromisso reconstruido, nao uma
publicacao do status comercial. Nao e um candidato completo de locacao.

Nao foi encontrado contrato autonomo de retirada de estoque com todas essas
garantias no legado. Movimentos genericos de saida e Transporte/retirada nao
sao prova suficiente para criar tal comando. Retirada permanece indisponivel.

## Fontes compartilhadas e equivalencia

Extraidos por AST, sem modificar a fonte original:
- `operational-return.generated.mjs`: 29 declaracoes do Transaction Services,
  incluindo construtor de devolucao, assinatura e provas de recuperacao.
- `operational-context.generated.mjs`: 12 declaracoes do Domain Services para
  controle de revisao, registro da operacao, checkpoint e clonagem estrita.

`operational-return-planner.mjs` recebe somente textos JSON estritos. Resolve
locacao/item/peca exatamente, deriva indice do item e contexto da raiz, chama
o construtor original e acrescenta as provas pelo mesmo codigo legado. Nao
recebe saldos, historicos, snapshots finais ou assinaturas da interface.

Foi comparado o candidato COMPLETO com o construtor original executado em VM
independente: retorno parcial e integral para os cinco formatos de ID, incluindo
parcelas financeiras sentinela, historicos, auditoria, provas e campos futuros.
Isso demonstra equivalencia do CONSTRUTOR e da preparacao, NAO equivalencia de
um executor IndexedDB operacional completo. Nao houve persistencia simulada no
aplicativo nem chamada de executor legado dentro da transacao IndexedDB.

O resultado chama-se `candidatoLegadoTexto`, indica `registroDisponivel:false`
e NAO pode ser apresentado como candidato v2 pronto para publicacao.

## Dependencias comprovadas e bloqueios

1. O construtor original exige snapshot v1, valida exatamente seu formato e o
   compara com uma construcao interna tambem v1. Substituir somente o callback
   por v2 nao funciona. E necessario versionar esse contrato compartilhado,
   mantendo o comportamento legado e demonstrando paridade dos dois modos.
2. O mesmo construtor limita historicoAlteracoes com slice(-240). O preparador
   novo bloqueia entradas que perderiam historico e saldos fisicos impossiveis;
   nao preserva aparencia de sucesso descartando evidencias antigas.
3. O validador global de ensaio financeiro recusa pecas, devolucoes, movimentos
   e locacoes com campos operacionais. Nao foi afrouxado nem contornado removendo
   esses campos da raiz. A composicao global precisa validar todos os dominios
   juntos antes de registrar reserva/cancelamento/devolucao.
4. Identidade recuperavel em um checkpoint v1 NAO fornece, por si so, os
   predecessores de todos os eventos anteriores. Importar tal checkpoint como
   genesis vazio inventaria continuidade. Checkpoints recuperaveis e ambiguos
   continuam retornando recuperacao obrigatoria ate reconstrucao suficiente.
5. Reserva e cancelamento legados ainda misturam escritores globais, caches,
   historicos, tempo e efeitos de interface. Os candidatos completos dessas
   operacoes nao foram declarados extraidos nem equivalentes nesta entrega.

O ledger aceita somente genesis sem reservas, movimentos, retornos ou historico
operacional anterior. Mantem o JSON integral da base original e nunca reescreve
registros antigos para faze-los passar. Para historias nao vazias, a ausencia de
uma cadeia suficiente continua sendo impedimento real, nao apenas falta de teste.

Assinatura canonica e replay sao provas de consistencia dentro da autoridade,
nao autenticacao comercial nem protecao criptografica contra administrador que
reescreva toda a base e todas as provas. O modulo puro nao promove texto da UI
a snapshot autoritativo; seu chamador futuro deve obter a raiz na transacao.

## Registro de comandos

NENHUM comando operacional adicional registrado. Continuam os quatro de
Transporte e os oito financeiros, nos perfis inativos anteriores. Reserva,
liberacao, cancelamento, devolucao, retirada e conversao nao foram habilitados.

Os testes nativos usam um descritor `ensaio.ledger.v2` definido SOMENTE no harness
externo. Ele persiste o envelope de ledger sintetico na autoridade existente,
sem modificar os registros operacionais da raiz. Nao e registro no gateway do
aplicativo nem implementacao completa dos comandos pendentes.

## Testes executados

Evidencias novas fora do Git: `../_external-tests/indexeddb-stock-ledger-20261030`.
Relatorios antigos foram preservados, com redirecionamento das novas regressoes.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Ledger, adulteracoes e equivalencia de candidato | 36 | 0 |
| Chromium / Playwright / IndexedDB real | 14 | 0 |
| Regressao focal de Transporte e dominio | 16 | 0 |
| Regressao focal nativa de Transporte/Financeiro | 21 | 0 |
| Total desta continuacao | 87 | 0 |

Cobertura: cinco IDs tipados, sobreposicao/insuficiencia, reserva/liberacao,
cancelamento e isolamento de identidades, retornos parciais/integrais, avaria,
predecessores, remocao/reordenacao/duplicacao/adulteracao de eventos, idempotencia
antes de novas escritas, colisao de operacaoId, ator divergente, campos futuros,
centavos e recusa de entradas externas com disponibilidade/snapshot prontos.

No navegador: duas abas disputando a mesma capacidade, um commit/um conflito;
segunda tentativa na revisao atual recusada por insuficiencia; rollback de
raiz/historico/auditoria/recibos com os cinco stores preservados; recuperacao de
resposta perdida via novo cliente; revogacao apos preparo e console sem excecoes.
Nao houve teste visual de aba: nenhuma interface foi alterada.

O ensaio nao e contado como comprovacao de comandos completos de reserva ou
devolucao, nem como importacao bem-sucedida de historias v1. Esses itens seguem
pendentes. A equivalencia com executores completos de reserva/cancelamento nao
foi comprovada e nao e contabilizada como aprovada.

Verificacoes aprovadas: node --check dos quatro modulos novos, git diff --check,
SHA das declaracoes extraidas e preservacao das 187 declaracoes financeiras.

Hashes dos conjuntos gerados:
- Retorno: `a2b2788523e0ec84201dcb68d4b031c771be7efb44bb2c1feb1cee582b8a1ed6`.
- Contexto: `422e0c98c865170bcf178a907e0eeb8e1493c49dabcd0d2371ee39490d6e66fa`.
- Financeiro preservado: `1e9a1932f5b081dc11736f793f23942d37c7785d806184338160e71c8d0d01ae`.

## Revisao dirigida e decisao

Nao foram comprovados novos P0/P1 nos modulos inativos testados. Isso nao remove
o P1 legado nem comprova a integridade geral de bases historicas. Os bloqueios
acima impedem registrar comandos ou declarar Lote 3 concluido.

Proxima dependencia concreta: versionar o construtor de snapshot/devolucao sem
perda de historia, extrair os efeitos completos de reserva/cancelamento e compor
o validador global operacional com o financeiro. Somente depois demonstrar a
equivalencia integral e registrar cada comando. Nao iniciar Lote 4.

Nenhum JavaScript rastreado foi alterado nesta continuacao. Os quatro modulos
novos nao sao importados por index/abas/gateway atual; nenhum cache foi mudado.
Transaction Services continua 2.62. Os arquivos locais anteriores permanecem.

Git: main/HEAD/origin/main em `8688d827fb338a0c7582a2cbe37ea12c464cc8cb`,
13 arquivos rastreados modificados anteriores; diff acumulado inalterado de
1867 insercoes e 1055 exclusoes. Modulos e documentos novos seguem nao rastreados.
Nao houve git add, commit, push, publicacao, ativacao ou migracao real. Desktop,
POCs, dq, patches, 7A e evidencias anteriores foram preservados.

## Continuacao de integracao operacional

Ver `INDEXEDDB_LOTE3_INTEGRACAO_OPERACIONAL.md`. O construtor agora suporta
modo v2 explicito sem truncamento e rejeita downgrade; ha prova privada de
continuidade entre checkpoints arquivados. Cache 2.63. Sao 137 verificacoes
focais aprovadas nesta continuacao. Os bloqueios anteriores de snapshot v1 e
truncamento foram resolvidos no novo modo; a composicao global e os construtores
completos de reserva/cancelamento continuam pendentes. Nenhum comando registrado.
