# Lote 4: salvamento de propostas (inativo)

## Entrega

- `proposta.criar.v1` e `proposta.editar.v1` registrados exclusivamente no
  `criarGatewayInterdominiosDeEnsaio`: 25 comandos no total.
- Nenhum import no index, nenhuma ativacao, nenhuma migracao real. O bloqueio
  `PERSISTENCIA_PROPOSTA_SEGURA_INDISPONIVEL` permanece no Salvar legado.
- Nao foram registrados comandos de anexar/remover documentos, nova revisao
  comercial, status, duplicacao, exclusao ou conversao. Editar uma proposta ja
  vinculada a locacao tambem permanece fora do perfil, inclusive locacao ID 0.

## Regra compartilhada

`propostas.js` fornece `construirPropostaComercialCalculada`, utilizado pelo
coletor real e pelo artefato ESM gerado. O artefato contem 109 declaracoes do
mesmo AST, cada uma com SHA-256 no manifesto. Nao editar formulas no artefato.

O gerador e seu verificador estao em
`../_external-tests/indexeddb-proposals-20261103/build.cjs`.
Comando de verificacao, executado a partir do workspace pai do repositorio:

```text
node _external-tests/indexeddb-proposals-20261103/build.cjs --check
```

SHA-256 do artefato nesta entrega:
`4fe8c99f8b51e00d818a7e98c268f02d3189818cfb6be87111d05e7f1cbe0e6d`.

Nao ha novas formulas fiscais/comerciais. Honorarios, encargos, INSS,
gross-up, NF, depreciacao/custo proprio, custos detalhados, margem,
arredondamentos e datas usam as funcoes originais. Somente a leitura de sessao,
o relogio e o aviso de interface sao substituidos por contexto explicito e
coleta pura de avisos. Nenhum I/O nos planejadores.

## Comandos

Criacao: `{ id, campos, itens }`.
Edicao: `{ propostaReferencia, campos, itens }`.

`campos` permite somente entradas comerciais declaradas no schema: referencia
tipada do cliente OU cliente manual sem ID, evento, condicoes de pagamento,
custos, parametros comerciais/fiscais e escopo. Referencias de cadastro sao
resolvidas exatamente e snapshots sao construidos na autoridade.

`itens` contem entradas editaveis, nunca totais finais. Na edicao,
`indiceOrigem` identifica explicitamente o item anterior, na raiz vinculada a
revisao esperada. Indices ausentes indicam itens novos; indices repetidos ou
inexistentes sao recusados. Nao se procura item por descricao. Isso preserva
extensoes do item mesmo quando ha reordenacao. O indice nao e persistido.

`tipoReferencia` e opcional: caso exista, resolve um Tipo exato e persiste
`tipoId` sem coercoes. A categoria comercial da linha NAO e o catalogo Tipos
nem a Categoria Financeira. Nao existe inferencia entre esses dominios.

Politica de custo proprio aceita escolha de modo e percentual, mas nao uma
evidencia/snapshot de politica do navegador. A origem e a data sao reconstruidas
da politica anterior, da configuracao autoritativa e do relogio da operacao.
Custos detalhados editados para zero nao reutilizam totais anteriores.

IDs, codigo automatico, revisao comercial, status, criacao, anexos, documentos,
historico de revisoes e vinculos anteriores ficam sob controle da autoridade.
Campos futuros do registro e de objetos/itens anteriores sao preservados.
Os limites seguros rejeitam resultados monetarios fora da faixa suportada;
nao foi substituida a matematica comercial por outra implementacao em centavos.

## Journal e validacao

- Usa os mesmos cinco stores e o mesmo protocolo de revisao/recibos existente.
- O redutor concreto e reexecutado para comparar a raiz inteira; antes e
  depois passam pelos validadores de Financeiro, Estoque, Transporte e cadastro.
- Propostas nao vazias exigem comprovacao privada vinculada ao texto exato da
  raiz, alem da validacao comercial, referencias e cadeia de auditoria.
- Assinatura de plano, identidade, ator, timestamps, predecessores, snapshots
  anterior/posterior e cauda atual sao confrontados. Nenhuma regra financeira
  foi removida, nenhum booleano fornecido pela interface substitui essa prova.
- O registro atualiza `ultimaEdicao` e o journal avanca sua propria revisao.
  Isso NAO incrementa nem sobrescreve a revisao comercial da proposta.
- Idempotencia e recuperacao usam o recibo original. Reconhecimento de recibo
  nao regrava documentos, auditoria ou historico.
- Sucesso somente em `transaction.oncomplete`. Falha apos commit pode exigir
  recuperar o resultado; nao significa que um commit confirmado foi desfeito.

Importacao permanece fechada na origem sintetica exata de ensaio. Registros
legados normalizados e comprovaveis podem ser ancora sintetica; isso nao
certifica importacao geral de bases reais. Um snapshot com eventos nativos de
propostas NAO pode ser usado como substituto do journal/recibos originais.

## Evidencias executadas

Em `../_external-tests/indexeddb-proposals-20261103/`, sem reescrever evidencias
anteriores:

| Grupo | Aprovados | Reprovados finais |
| --- | ---: | ---: |
| Planejadores, schema, adversariais e preservacao | 37 | 0 |
| Coletor original: objeto comercial completo, criar/editar e dois modos NF | 4 | 0 |
| Chrome, IndexedDB real, propostas e duas abas | 27 | 0 |
| Interdominios com proposta durante oito comandos financeiros e Transporte | 28 | 0 |
| Regressao Clientes/Tipos | 26 | 0 |
| Regressao operacional/composicao mista | 23 | 0 |
| Total | 145 | 0 |

Quatro stores recebem escritas nos comandos; `controle` e somente lido. Foram
comparados os cinco stores em rollback, incluindo aborto apos sucesso do
request final de recibo. A verificacao do controle comprova ausencia de escrita,
nao simula uma escrita que o protocolo nao realiza.

Os testes do coletor original substituem somente as fronteiras de leitura de
formulario/sessao por entradas sinteticas equivalentes, sem substituir as
formulas ou o normalizador. Comparam o objeto comercial inteiro. A auditoria
transacional nova tem contrato proprio: snapshots integrais, assinatura e
operacao; nao e alegada igualdade com o log textual antigo. Extensoes e anexos
sao adicionalmente comparados byte a byte com a origem autoritativa.

Foram exercitados conflitos, recibos, reinicializacao, permissao revogada,
resposta indisponivel apos commit, adulteracao convergente, IDs tipados,
referencias ausentes, rollback, entradas hostis com zero traps e preservacao
de Financeiro/Transporte. Nao houve teste visual nem ativacao da tela.

## Limites e proximo passo

Nenhum P0/P1 remanescente comprovado nos perfis exercitados. Nao e liberacao
para producao: identidade/autorizacao continuam sendo contratos de ensaio,
sem garantia comercial de autenticacao no servidor. Historicos sem prova ou
nao normalizaveis continuam recusados; importacao e corte de autoridade nao
estao autorizados. Replay de snapshots completos ainda precisa de avaliacao
de desempenho em bases grandes antes de ativacao.

Proximo passo: inventariar e migrar, sob autorizacao, escritores auxiliares de
documentos, revisoes, duplicacao, status e exclusao. Conversao depende da
composicao dos dominios envolvidos e permanece bloqueada. Nao ativar o Salvar
antes do corte unico de autoridade e da migracao dos demais escritores.

## Arquivos desta execucao

- Alterados: `assets/js/modules/propostas.js`,
  `assets/js/core/interdomain-command-registry.mjs`,
  `assets/js/core/financial-command-registry.mjs`,
  `assets/js/core/operational-stock-ledger.mjs`, `index.html`.
- Criados: `assets/js/core/proposal-command-kernels.mjs`,
  `assets/js/core/proposal-kernel.generated.mjs`, este documento e novos
  ensaios/evidencias no diretorio externo acima.
- Cache Propostas: 4.30. Domain 12.16, Transaction 2.66 e Estoque 2.10
  preservados. Nenhum ESM de ensaio adicionado aos scripts da pagina.
- Git: `main`, HEAD/origin/main
  `8688d827fb338a0c7582a2cbe37ea12c464cc8cb`; 16 arquivos rastreados
  modificados, nada staged, modulos/docs locais nao rastreados preservados.
  Sem add, commit, push ou publicacao. `dq` e nove patches nao foram abertos.
