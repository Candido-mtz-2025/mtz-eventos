# Fronteiras de Estoque da conversao no Lote 4

O gateway de ensaio continua inativo nas abas e tem 36 comandos.
`proposta.converter_em_locacao.v1` nao foi registrado.

## Certificado nesta rodada

`validarIdentidadeItensLocacaoTexto` confere a identidade estrutural de
linhas. Uma linha explicitamente terceirizada, com quantidade propria
zero e quantidade terceirizada igual ao total, pode nao ter peca. A
validacao nao fabrica vinculo, nao muda a linha e nao emite prova
fisica, capacidade do journal ou autorizacao para importar a raiz.
Linhas proprias e mistas continuam exigindo peca tipada valida.

A reserva inicial existente aceita uma linha mista somente se a
composicao explicita for consistente e houver disponibilidade da
parcela propria. O planejador e o construtor existentes continuam
produzindo os movimentos, snapshots e provas causais. Nao houve
alteracao do executor legado, do espelho gerado, das contas ou de
formulas comerciais. Ajuste, devolucao e cancelamento mantem seus gates.

## Contraexemplo e dependencias

O executor legado aplica conversao de um item terceirizado sem peca
e deixa a locacao nao reservada. O cadastro estrutural acima aceita
essa linha, mas a prova fisica atual permanece recusando-a. O contrato
do snapshot compartilhado de reserva exige peca em cada linha,
inclusive a que nao movimentaria estoque. Portanto a validacao
estrutural nao deve substituir a prova fisica atual.

O executor de conversao ainda precisa de um redutor concreto que
reconstrua cliente, locacao, proposta, transporte e evidencias a partir
da raiz, e da integracao ao journal e aos validadores globais. A prova
fisica precisa distinguir a linha excluida de movimentos sem excluir
seus dados do contrato da locacao. A fronteira financeira so podera
reconhecer ausencia de conta mediante replay desse redutor e comparacao
integral, sem antecipar a criacao da conta. Nao ha comando de criacao
de Conta a Receber nesse registro de ensaio; os comandos de recebimento
existentes operam sobre uma conta ja presente.

Nao foi concedida excecao financeira nem admitida importacao geral
de locacoes terceirizadas sem peca. Marcador fabricado e ausencia
de conta sem prova continuam recusados. Nenhum comando de conversao,
transporte de conversao ou criacao posterior de conta foi certificado
em IndexedDB nesta rodada.

Os ensaios sinteticos estao em
`../_external-tests/indexeddb-conversion-boundaries-20261104/`.
Cache Propostas 4.30, sem ativacao, commit, push ou publicacao.
