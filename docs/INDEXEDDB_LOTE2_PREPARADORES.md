# Preparadores autoritativos financeiros: continuacao focal

## Decisao: Lote 2 ainda bloqueado para registro monetario

Os preparadores das seis familias foram separados e a composicao pura foi
comparada integralmente com os executores. O bloqueio restante nao e falta de
calculo do candidato: o contrato da autoridade nao reconhece uma operacao
historica idempotente sem gravar um novo evento. Nao se alterou a autoridade
nem se registrou um comando monetario para contornar essa dependencia.

O aplicativo continua sem IndexedDB ativo. Orcamentos, reservas pelo atalho
legado e 7A continuam bloqueados. Nenhuma migracao real ou lote 3 foi iniciado.

## Preparadores compartilhados com os executores

Em transaction-services.js foram extraidos por AST, preservando as expressoes
e a ordem dos caminhos legados:

- Seis guardas de entrada (AR, AP, ambos os estornos, ambas as conciliacoes).
  Os testes de obrigatorias/dependencias de I/O continuam nos executores, fora
  das guardas puras. O operador OR e sua ordem relativa foram preservados.
- resolverContextoRecebimentoFinanceiroInterno: resolve exatamente a locacao.
- prepararCalculosRecebimentoFinanceiroInterno: reconcilia total, sinal, saldo,
  conta/parcela, limites e assinatura; devolve tambem o valor normalizado que o
  executor usava como variavel local. Nao recebe esse saldo de um formulario.
- resolverContextoEstornoRecebimentoFinanceiroInterno: resolve a cadeia original
  e o disponivel para estorno contra o snapshot.
- prepararContextoConciliacaoReceberFinanceiroInterno: alvo, conciliacao vigente,
  original, diferenca, referencias e cronologia.
- resolverContextoConciliacaoPagarFinanceiroInterno: alvo e registro esperado.
- validarContextoConciliacaoPagarFinanceiroInterno: uso de operacaoId, situacao,
  disponibilidade, diferenca, datas e vinculo de desconciliacao.
- validarAvancoRecebimentoFinanceiroInterno e
  validarLimiteEstornoRecebimentoFinanceiroInterno: regras anteriores ao candidato.
- Duas funcoes de campos especificos das conciliacoes/desconsideracoes.

O restante da resolucao/cronologia AP ja esta nos construtores compartilhados
e nas funcoes puras existentes. Assinaturas, normalizadores e localizadores de
evidencias sao reutilizados, nao recalculados por outra formula independente.

prepararEstadoOperacionalInterno agora delega ao mesmo nucleo puro de preparacao
da raiz. A dependencia do validador global de encargos fica no adaptador legado,
resolvida no mesmo ponto logico da validacao anterior. Foram comparados os casos
de aceitacao, recusa e excecao. No ensaio puro, encargos nao vazios sao recusados
explicitamente: nao se omite a validacao nem se desbloqueia a 7A.

## Composicao pura e fronteira

planejarOperacaoMonetariaAutoritativaInterna combina os mesmos preparadores,
validadores, localizadores de evidencias, assinaturas e construtores. Nao chama
executor completo, armazenamento, publicador, sync ou interface. Para a
autoridade unica, usa um snapshot validado, nao duas copias como se fossem duas
fontes de autoridade. A comparacao memoria/disco do caminho legado permanece
inalterada nos executores.

financial-kernel-contracts.mjs oferece planejarFinanceiroTexto com entradas
primitivas JSON estritas e whitelist por modalidade:

- receber / pagar;
- estornar_recebimento / estornar_pagamento;
- conciliar_recebimento / desconciliar_recebimento;
- conciliar_pagamento / desconciliar_pagamento.

O DTO admite referencias e dados solicitados (valor textual, data bancaria,
motivo e comprovante validado), nunca saldo anterior/final, historico, auditoria,
assinatura ou snapshots de classificacao. O estado de origem e o snapshot lido
pela futura autoridade, nao um snapshot da UI. Ator, operacaoId e instante sao
metadados do bootstrap/autoridade; nao campos aceitos no DTO do formulario.

Todas as resolucoes, saldos, parcelas, assinaturas e evidencias derivam desse
estado interno. O resultado e CANDIDATO_PLANEJADO ou OPERACAO_JA_CONCLUIDA,
ou falha explicita. Nunca significa commit/publicacao. Na repeticao, o snapshot
de entrada e devolvido sem mudar metadados. Para um candidato novo, a revisao
esperada continua pertencendo a autoridade; ultimaEdicao legada e metadado,
nao controle de concorrencia. O ensaio exige esse metadado como inteiro seguro
e nao converte silenciosamente formatos legados textuais.

A composicao nova nao esta ligada a uma aba. Os executores publicados somente
passaram a chamar os preparadores compartilhados, mantendo autorizacao, travas,
leituras, idempotencia, persistencia e publicacao nos mesmos caminhos anteriores.
Isso NAO corrige a concorrencia global do localStorage nem cria nova gravacao.

## Fonte unica e artefato

financial-kernels.generated.mjs tem agora 173 declaracoes com hashes por corpo.
A unica fonte de manutencao das regras e transaction-services.js; o modulo ESM
e um espelho mecanico verificado, nao uma versao manual independente. O gerador
rejeita executores e dependencias fora do fechamento puro. Mudou a origem:
regenerar, executar --check e comparar novamente antes de utilizar o artefato.

## Dependencia demonstrada no IndexedDB

Repro sintetico, somente no harness (nao no registro do aplicativo):

1. Inicializar a autoridade com um snapshot valido que ja contem pagamento e
   todas as evidencias do operacaoId original, mas nao seu recibo IndexedDB.
2. Preparar a mesma operacao e reconstruir o instante original a partir da prova
   validada, nao de um saldo enviado pela interface.
3. O planejador devolve OPERACAO_JA_CONCLUIDA e o mesmo snapshot.
4. O contrato atual `aplicar -> snapshotTexto` perde essa distincao. Ao devolver
   o snapshot igual, ele grava revisao, historico, auditoria e recibo novos e
   retorna COMMIT_CONFIRMADO.

Prova registrada: recibos de 1 para 2 e auditorias de 1 para 2, com snapshotTexto
inalterado. Os valores financeiros nao foram duplicados; a semantica idempotente
de zero gravacoes nao foi preservada. Uma igualdade simples de snapshots nao
deve virar um reconhecimento generico: tambem poderia encobrir erro de redutor.

Por isso nenhum descritor monetario foi incluido em criarRegistroFinanceiroDeEnsaio.
O unico comando preparado nesse registro continua sendo catalogo.operar.v1.
Os descritores usados no browser sao exclusivos do harness externo e servem
para demonstrar concorrencia e esta limitacao, nao para autorizar integracao.

Menor dependencia necessaria: contrato explicito de reconhecimento historico
na mesma transacao que le/valida raiz, journal, recibos e evidencias, antes de
qualquer put/add. Deve devolver resultado idempotente sem gravar nem incrementar
revisao, reconhecer conflito/adulteracao e manter replay verificavel. Nao usar
uma consulta fora da transacao, recibo inventado ou commit de snapshot identico
como substituto. Autorizar essa extensao da fundacao separadamente.

Tambem permanecem os gates anteriores: validacao global de importacao completa,
dominios fora do financeiro, criacao/reclassificacao/administrativos ainda fora
do registro monetario, continuidade, fencing remoto e identidade comercial.
Nada nesta entrega autoriza lotes 3 a 7 ou ativacao.

## Testes efetivos desta continuacao

Harness novo: ../_external-tests/indexeddb-lote2-preparadores-20261029/.
Baseline das fontes anteriores preservado em baseline/. Resultados antigos dos
lotes permanecem separados dos novos relatos. extract.cjs e extract-extra.cjs
registram a transformacao; build.cjs verifica o fechamento puro e seus hashes.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Preparadores, equivalencia integral e hostis | 39 | 0 |
| Regressao focal dos nucleos/projecoes | 31 | 0 |
| Regressao AP/conciliacao diretamente afetada | 29 | 0 |
| IndexedDB real, incluindo reproducao da dependencia | 9 | 0 |
| Total de verificacoes | 108 | 0 |

Das 9 verificacoes de browser, uma COMPROVA A LIMITACAO, nao uma funcionalidade
aprovada. Logo, os numeros acima nao liberam registro/publicacao monetaria.

Os 39 testes comparam fontes antes/depois, incluindo retornos, raiz, snapshot
persistido e efeitos do harness legado. Cada contexto capturado e convertido
em comando sem valores finais; o preparador reconstroi o candidato e compara
todos os campos, parcelas, proveniencia, evidencias, snapshots e historicos.
O replay puro devolve o mesmo snapshot sem mutacao. Incluem IDs 1, texto 1, 001,
UUID/hifen, parciais/totais, ambos os estornos, conciliacao/desconsideracao,
evidencias adulteradas e fontes ambiguas. Os mocks de I/O existem SOMENTE nos
harnesses externos para exercitar o caminho legado sinteticamente.

No browser: duas abas com mesma revisao e pagamento real planejado, um commit
e um conflito; resposta perdida recuperada por recibo; colisao de payload;
rollback de raiz/journal/auditoria/recibos/controle; repeticao apos abort;
console sem erros e zero localStorage. O descritor de teste chama exclusivamente
o preparador puro, nunca um executor legado dentro da transacao.

node --check, geracao --check e git diff --check conferidos. Nao se repetiram
auditorias gerais nem testes visuais de abas sem alteracao de interface.

## Arquivos e seguranca

Alterados: transaction-services.js, financial-kernels.generated.mjs,
financial-kernel-contracts.mjs e index.html (cache Transaction Services 2.59).
Criado este documento. Sem mudancas em autoridade IndexedDB, gateway, persistencia,
permissoes, migracoes ou projetos Desktop. Sem dados reais, commit ou publicacao.

Nao foi comprovado novo P0/P1 no caminho legado exercitado. A dependencia de
reconhecimento historico e bloqueante ANTES de registrar comandos; nao e uma
regressao publicada, pois a fronteira permanece inativa. O espelho gerado exige
disciplina de verificacao e ainda nao e um pipeline de distribuicao.

Decisao objetiva: preparadores das seis familias extraidos, mas Lote 2 AINDA
BLOQUEADO. Nao avancar ao Lote 3 nem tratar os resultados como aprovacao de ativacao.
