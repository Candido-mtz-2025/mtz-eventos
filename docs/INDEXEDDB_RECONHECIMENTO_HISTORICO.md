# Reconhecimento historico idempotente sem mutacao

## Resultado

Corrigida a dependencia reproduzida em INDEXEDDB_LOTE2_PREPARADORES.md.
Nenhum comando monetario foi registrado no aplicativo ou no gateway de producao.
IndexedDB continua inativo; Orcamentos, novas reservas e aprovacoes 7A continuam
bloqueados. A correcao nao conclui automaticamente os outros gates do Lote 2.

## Causa e contrato novo

Antes, `aplicar -> snapshotTexto` nao distinguia uma operacao historica comprovada
de um candidato novo. Snapshot igual ainda criava revisao, recibo e auditoria.
Comparar somente snapshots nao comprova a existencia nem a assinatura da operacao.

Cada definicao de comando pode fornecer a capacidade OPCIONAL e sincrona:

    reconhecerHistorico(snapshotTexto, dadosTexto, contextoInterno) -> texto JSON

Somente o bootstrap confiavel registra essa funcao, como os validadores e
redutores. Ela nao pode vir de um campo do comando/formulario. Nenhum booleano
ou snapshot enviado pelo navegador e considerado prova. A definicao e capturada
na criacao da autoridade; alteracoes posteriores no objeto de configuracao nao
mudam essa capacidade.

Saidas validas:

- `{estado:'nao_encontrada'}`: nenhuma prova; segue o caminho normal de revisao.
- `{estado:'invalida'}`: exige OPERACAO_REQUER_RECUPERACAO.
- `{estado:'conflito'}`: CONFLITO_OPERACAO_ID.
- Prova de estado comprovada com campos EXATOS: operacaoId, tipo, atorReferencia,
  assinaturaRequisicao, assinaturaHistorica, operacaoReferencia e snapshotTexto.

O contexto interno e congelado e inclui identidade/epoca, revisao atual/esperada
e assinaturaRequisicao. Esta e a representacao canonica do comando inteiro,
incluindo dados tipados, operacaoId, ator e identidade da base, sem a revisao
esperada. Isso permite reconhecer uma operacao antiga comprovada sem aceitar
outro payload ou um pedido sem prova numa revisao obsoleta.

A autoridade confere esquema da prova, operacaoId, tipo, ator, assinatura da
requisicao e igualdade EXATA do snapshot contra o que acabou de ler. A prova
de dominio deve reconstruir a assinatura historica e reconciliar evidencias;
nao basta devolver os campos copiados do contexto. Retorno objeto, Proxy,
Promise, excecao ou prova com campos extras/divergentes falha fechado. Somente
texto JSON primitivo e decodificado; objetos retornados nao sao introspectados.

## Ordem e transacao

1. Validar proveniencia do token e autorizacao.
2. Ler todas as lojas dentro de uma transacao consistente.
3. Validar identidade/epoca, raiz, cadeia completa, auditoria, recibos e snapshots
   reconstruidos por redutores/validadores ja existentes.
4. Recibo proprio existente: manter a regra anterior, com assinatura exata;
   retornar OPERACAO_JA_CONCLUIDA ou conflito, sem chamar o reconhecedor.
5. Sem recibo: recusar revisao futura; executar o reconhecedor contra essa mesma
   raiz. Uma revisao anterior somente pode ser aceita com prova completa.
6. Revalidar autorizacao antes de devolver um reconhecimento.
7. Sem prova: consulta retorna nao encontrada; execucao compara revisao e segue
   o commit normal. Para tipos com reconhecedor, candidato igual sem prova exige
   recuperacao: nao se transforma um no-op nao comprovado em novo commit.

Retorno historico:

    codigo: OPERACAO_HISTORICA_RECONHECIDA
    historica: true
    idempotente: true
    gravado: false
    publicado: false
    recibo: null
    revisaoAtual: revisao autoritativa inalterada

Snapshot e comprovacao devolvidos sao congelados. Nenhum recibo retroativo e
inventado. A confirmacao so sai em transaction.oncomplete; abort nunca confirma.
O snapshot retornado informa o estado no ponto transacional da consulta, nao e
autorizacao de publicacao de uma nova raiz.

A execucao usa a mesma transacao readwrite com durability strict abrangendo
raiz, historico, auditoria, recibos e controle. Isso serializa a decisao com os
outros escritores IndexedDB dessas lojas, sem janela entre prova e revisao.
O ramo historico termina ANTES de qualquer put/add/delete/clear. Consulta por
recuperarResultado usa readonly, tambem sem mutacao. Nao ha segunda autoridade,
consulta fora da transacao para decidir a escrita, ou fallback localStorage.

Garantia comprovada: zero chamadas de mutacao e conteudo/revisoes das cinco
lojas identicos antes/depois. Isso NAO promete ausencia de qualquer I/O fisico
interno do navegador (leitura, abertura, locks ou manutencao de arquivos).

## Reconhecedor financeiro puro e inativo

financial-history-recognition.mjs fornece uma fabrica controlada para oito
modalidades: recebimento/pagamento, respectivos estornos e conciliacao/
desconciliacao. Nao registra nenhuma delas automaticamente.

O reconhecedor decodifica o snapshot interno, localiza o registro primario unico
do dominio pelo operacaoId e obtem ator/instante/assinatura das provas armazenadas,
nunca do formulario. IDs continuam tipados, sem comparar String(id).

Revalida Receber, Pagar, classificacoes e conciliacoes, depois chama o mesmo
planejador compartilhado do Lote 2, com metadados reconstruidos da operacao
original e ator autorizado. Exige idempotencia e snapshot inteiro inalterado.
Assim referencias, parcelas, saldos, assinatura, historicos, auditoria e demais
evidencias precisam reconciliar com o estado atual. Registros orfaos, duplicados,
adulterados ou presentes somente em historicos nao sao prova suficiente.

As limitacoes dos preparadores continuam explicitas: encargos nao integrados
sao recusados e nao se desbloqueia 7A. Autorizacao local por callback nao e
autenticacao comercial verificavel. O contrato pressupoe codigo de bootstrap e
validadores confiaveis, como o restante da autoridade; nao protege contra um
administrador local que substitua o proprio programa/capacidades.

## Testes dirigidos

Harness/evidencias novos fora do Git:
../_external-tests/indexeddb-historico-20261029/.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Provas financeiras e equivalencia com repeticao legada | 20 | 0 |
| IndexedDB/gateway/concorrencia e falhas | 38 | 0 |
| Regressao da fundacao diretamente alterada | 41 | 0 |
| Total | 99 | 0 |

A reproducao de controle usa o contrato sem reconhecedor e confirma o commit
indevido de um no-op historico. Com a capacidade, o mesmo caso devolve historico
reconhecido, sem incrementar revisao/recibo/auditoria e sem chamar aplicar.

Instrumentados put, add, delete e clear dos stores nativos. Testadas identidades
1, texto 1, 001 e UUID; oito modalidades; assinatura/prova divergente; ausencia,
duplicidade e adulteracao; revogacao durante a prova; revisao futura; revisao
obsoleta sem prova e reconhecimento legitimo apos operacao posterior; recibo
normal; perda de resposta; falhas de leitura/abertura/abort; confirmacao somente
apos complete. Duas abas reconhecem a mesma operacao com zero mutacoes; se uma
delas pede dados divergentes, somente a prova valida recebe sucesso.

Gateway padrao continua INATIVO. O gateway de ensaio encaminha a capacidade
sem publicar e rejeita tokens forjados. Os descritores financeiros desses testes
existem SOMENTE no harness, nao no registro do aplicativo.

Os 41 testes foram repetidos porque o protocolo central da autoridade mudou.
Nao se repetiram indiscriminadamente os 108 testes financeiros anteriores.
Fontes/testes/evidencias anteriores permanecem separados dos novos relatos.

## Arquivos, caches e decisao

- Alterado: assets/js/core/indexeddb-authority.mjs.
- Criado: assets/js/core/financial-history-recognition.mjs e este documento.
- Nao alterados: gateway, codec, executores, artefato de 173 declaracoes,
  persistencia legada, permissoes, migracoes, index.html e projetos Desktop.
- Caches inalterados. Transaction Services permanece 2.59; os modulos novos nao
  sao carregados pelo index. Nenhum dado real ou backup real foi acessado.

Esta dependencia esta corrigida para os ensaios demonstrados. Nenhum novo P0/P1
foi comprovado. Nao declarar Lote 2 concluido: continuam pendentes registro
condicionado dos comandos e validacao global completa/compatibilidade de
importacao descritos nos relatos anteriores. Nao liberar lotes 3 a 7 ou ativacao.

Sem git add, commit, push ou publicacao. dq e patches nao foram abertos/alterados.
