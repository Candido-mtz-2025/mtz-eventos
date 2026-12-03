# Conversao no gateway inativo - 2026-11-05

Base Git: 8688d827fb338a0c7582a2cbe37ea12c464cc8cb.
Nenhuma ativacao, importacao de dados reais ou publicacao.

## Correcao do perfil sem estoque proprio

O gate ESTOQUE_AUSENTE aceitava catalogo vazio apenas sem locacoes. A
conversao 100% terceirizada produz uma locacao sem efeito fisico; portanto
essa condicao rejeitava o resultado legitimo mesmo com replay integral.

A prova agora aceita catalogo vazio quando todas as locacoes coincidem
integralmente com origens de conversao comprovadas pelo contexto privado
do journal. Cada item deve ter quantidade total inteira positiva, origem
terceirizada, quantidade propria zero, quantidade terceirizada igual ao
total, nenhuma peca e nenhuma devolucao/avaria propria. As colecoes de
movimentos e devolucoes devem continuar vazias.

Nao se cria catalogo nem se normaliza uma colecao ausente. Raizes com
estrutura obrigatoria ausente continuam invalidas. Com catalogo existente,
a materializacao fisica anterior continua obrigatoria. A correcao nao
dispensa validacao fisica de reservas, itens proprios ou mistos.

O reconhecimento sem catalogo exige a locacao integral da origem. Evolucoes
administrativas desse perfil que alterem a locacao nao estao certificadas;
nao ha permissao generica para ignorar diferencas.

## Registro

proposta.converter_em_locacao.v1 foi registrado exclusivamente em
criarGatewayInterdominiosDeEnsaio. Ha 37 comandos no gateway inativo.
A permissao e converter_proposta_locacao. A intencao contem apenas
propostaReferencia; ator, operacao, revisao e horario sao fornecidos pelo
contrato da autoridade, sem plano pronto da interface.

O callback local de autorizacao nao constitui autenticacao comercial forte.
Nenhum modulo novo e carregado pelas abas; Salvar legado e 7A seguem
bloqueados. Nao ha fallback para localStorage.

## Evidencias externas

Diretorio: _external-tests/indexeddb-third-party-final-20261105.

- certification.cjs --native: 28 verificacoes aprovadas, sem injecao de
  registro ou alteracao de validadores do gateway servido.
- native-legacy-equivalence.json: cinco raizes persistidas comparadas
  integralmente com o executor legado real, usando o plano derivado pela
  montagem compartilhada e os mesmos metadados.
- registry-check.cjs: duas verificacoes; gateway real com 37 comandos.
- regression.cjs interdomain: 28 verificacoes.
- regression.cjs mixed: 23 verificacoes.
- stock-transport-regression-results.json: 11 verificacoes.
- Suite legada conversao-proposta-transacional-test.cjs: 58 testes.
- transport-identity.cjs: 11 conversoes comparadas integralmente.

Perfis comparados com o legado: terceiro/cliente novo/sem catalogo/sem
transporte; terceiro/cliente existente/sem catalogo/com transporte;
terceiro/catalogo existente; proprio/com transporte; misto/com transporte.
Foram usados IDs numerico, textual, 001, UUID e hifen.

O plano e capturado apenas por instrumentacao de teste, sem alterar a raiz
persistida, os validadores ou a decisao de commit. Nenhum plano externo e
aceito pelo comando registrado.

Foram comprovados conflito entre duas abas, rollback apos solicitacao do
recibo, repeticao e recuperacao por recibo, primeira reserva propria e
mista, recusa de reserva exclusivamente terceirizada, preservacao do
Financeiro e rejeicao de adulteracoes convergentes de origem, vinculo,
snapshot, saldo fisico, movimento e predecessor.

## Custos e limites

No ensaio nativo, cinco leituras da revisao 3 tiveram mediana 445 ms e p95
588 ms incluindo replay; abertura/leitura bruta dos stores teve mediana
2 ms e p95 17 ms. Conversoes dos cinco perfis, incluindo leituras do
harness, ficaram entre 836 ms e 1152 ms. Sao amostras sinteticas, nao
ensaio de capacidade nem separacao completa dos custos de cada dominio.
Os resultados anteriores de sequencias mais longas permanecem validos
como alerta de desempenho. Nao foi criado cache autoritativo paralelo.

Nao se certifica criacao posterior de Conta a Receber para a locacao
convertida. O recebimento intercalado usa conta preexistente certificada.
Historicos legados ambiguos, encargos 7A e importacao geral permanecem
bloqueados. A certificacao cobre somente os perfis executados.

## Encerramento funcional e ativacao

O conjunto comercial inativo inclui Clientes e Tipos, criacao/edicao de
propostas, anexos, revisoes, duplicacao, status, exclusao, registro de
previa de PDF, configuracoes comerciais/fiscais e conversao.
Nao existe confirmacao de download de PDF ou restauracao de revisao
inventada. Os documentos anteriores sao evidencias historicas das fases.

Nao ha aba migrada para a nova autoridade. O corte dos escritores
legados, importacao validada, protecao contra clientes antigos,
sincronizacao remota e recuperacao geral continuam dependencias de
ativacao. O registro da conversao nao libera estes caminhos nem conclui
a migracao completa do aplicativo.
