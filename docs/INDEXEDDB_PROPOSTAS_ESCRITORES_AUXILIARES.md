# Escritores auxiliares de propostas no gateway de ensaio

O gateway registra `proposta.anexo_adicionar.v1`, `proposta.anexo_editar.v1`,
`proposta.anexo_remover.v1`, `proposta.revisar.v1`, `proposta.duplicar.v1`,
`proposta.status.v1`, `proposta.excluir.v1`, `proposta.pdf_previa.v1` e
`config.orcamento_frete_padrao.v1`. Nada foi ligado as abas.

- Anexos sao vinculos HTTP(S), sem credenciais na URL. Remocao nao apaga
  arquivos externos. Edicao conserva ID tipado, origem e extensoes.
- Revisao conserva historico, copia os vinculos com IDs deterministas por
  proposta e guarda o ID tipado do anexo de origem. Duplicacao inicia rascunho
  sem anexos ou historico de revisoes. Nao ha restauracao de revisao.
- Envio e aprovacao usam as pendencias do legado sobre a raiz persistida.
  Recusa e cancelamento requerem motivo. O comando nao aceita `convertida`.
- Exclusao exige `excluir_registro`, recusa vinculos em revisoes e referencias
  conhecidas na raiz (inclusive locacao e financeiro) e conserva o registro
  anterior na auditoria. O ID excluido nao pode ser reutilizado.
- O legado grava uma acao de PDF ao abrir a previa, antes de salvar.
  O comando de ensaio registra somente `pdf_previa_solicitada`, com tipo
  interno/cliente e validacao de prontidao. Nao renderiza, nao baixa, nao
  declara arquivo gerado nem exportacao concluida. Nao aceita atestado de
  exportacao da interface.

As mutacoes sao reconstruidas dos DTOs e da raiz autoritativa. Os snapshots
anterior/posterior da auditoria comercial e os recibos sao derivados, nao
enviados pela interface. Anexos, status e previa preservam o contexto
comercial do registro. Revisao e duplicacao calculam um novo rascunho com o
contexto do proprio evento. O gate global de cada dominio continua ativo.

## Padroes e configuracao fiscal

`aplicarConfigOrcamentoProposta` distingue aplicacao no formulario (sem
escrita na raiz) e salvar padrao global. O segundo escreve `padroesOrcamento`,
`categoriasOrcamento`, `valorKmFretePadrao` e `perfilFiscalEmpresa`.
Edicao de categorias e matriz fiscal no dialogo alimenta esse mesmo
salvamento, nao constitui outro escritor transacional de proposta.

Apenas o efeito escalar de frete por km foi registrado nesta rodada, com
permissao `configuracao`. Nao altera propostas existentes. A confirmacao fiscal
anterior continua disponivel no ensaio e nao autentica contador. O salvamento
composto de categorias, padroes e perfil fiscal geral nao foi migrado: ainda
exige portar coleta, normalizacao e validacao da configuracao como um todo.

## Limites e encerramento

A conversao continua bloqueada. Ela exige uma operacao conjunta para cliente,
proposta, locacao, estoque, financeiro, transporte e auditoria. Propostas ja
vinculadas a locacao nao integram o perfil de escrita ensaiado. Referencias de
dominios futuros precisam ser incluidas na politica de exclusao antes de
qualquer ativacao. A confirmacao real de exportacao nao existe nesse contrato.

O Lote 4 permanece aberto para o salvamento composto de configuracao e a
validacao interdominios da conversao. Nenhum motor ou store novo foi criado.

O ensaio reexecuta o journal inteiro. Sequencias longas ficaram mais
custosas; nao houve ensaio de capacidade para uso real. A paridade dos
executores compara as propostas inteiras, exceto o identificador novo do
link copiado na revisao. A nova auditoria registra o efeito transacional,
nao replica as mensagens de log da interface.

O extrator de ensaio acrescentou seis declaracoes ao espelho gerado. Os
hashes das 109 declaracoes anteriores permaneceram identicos. Propostas
4.30 e os scripts das abas nao mudaram.
