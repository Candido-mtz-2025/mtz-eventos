# Correcao focal: materializacao do Estoque na devolucao v2

Data: 2026-10-30. Infraestrutura inativa. Nenhuma aba ou comando legado foi
desbloqueado. Nenhuma autoridade de gravacao nova foi criada.

## Reproducao antes/depois

Antes de editar, o caso foi reproduzido usando as fontes locais: uma peca de
5 unidades com 2 reservadas, apos devolver 1, mantinha reservado=2 e disponivel=3
no candidato, embora o snapshot ja indicasse pendencia=1. O recalculo legado
produzia reservado=1 e disponivel=4.

Causa: o construtor atualizava itens, snapshot, movimentos, status e historicos;
o recalculo das pecas acontecia fora do candidato, sobre os globais da interface.
Assim, o candidato e o estado apos o recalculo nao eram equivalentes.

Agora:
- Retorno parcial de 1/2: reservado=1, disponivel=4, pendencia=1.
- Retorno integral: reservado=0, disponivel=5, pendencia=0 e status devolvido.
- Retornos parciais sucessivos produzem o mesmo estado operacional final.
- Avarias continuam reduzindo a disponibilidade conforme a normalizacao original.

## Regra compartilhada, sem I/O

`domain-services.js` contem `recalcularDisponibilidadeEstado`, que recebe as
colecoes explicitamente, uma referencia temporal explicita e, opcionalmente,
IDs brutos tipados dos equipamentos envolvidos. Nao acessa globais do aplicativo,
cache, persistencia, publicacao ou relogio corrente. Clona as colecoes antes do
calculo e retorna objetos independentes, preservando os campos futuros.

A regra de compromisso tambem foi compartilhada. A normalizacao de reserva com
registros explicitos foi separada do involucro que conserva o fallback legado.
Os retornos sao filtrados pela identidade bruta exata da locacao antes da
normalizacao, impedindo que retorno total de numero 1 libere locacao texto "1".
O Map de equipamentos continua usando os valores tipados, sem String(id).

O involucro `recalcularDisponibilidade` de estoque.js mantem somente o cache de
5 segundos e a aplicacao do resultado aos objetos existentes. Nao ha segunda
formula. A identidade dos objetos de peca da interface e preservada.

O construtor de devolucao usa essa mesma implementacao SOMENTE no modo v2,
antes de gerar as provas de integridade. Atualiza apenas as pecas da operacao;
as demais permanecem exatamente iguais, mesmo quando nao normalizadas. O modo
legado v1 conserva seu ponto de recalculo na interface. Nao ha migracao ou
substituicao silenciosa dos dados reais.

Antes de construir o retorno v2, a capacidade dos compromissos existentes e
conferida pela consulta tipada por periodo, usando as regras ja extraidas.
Reservas em periodos distintos nao sao recusadas simplesmente porque a soma
global ultrapassa a capacidade de um unico periodo. Inativacao bloqueia novo
uso, mas nao impede devolver equipamentos de compromissos existentes.

## Equivalencia completa

As fontes anteriores de Estoque, Domain Services e Transaction Services foram
preservadas como referencia externa antes da edicao. Uma VM independente executa
o construtor antigo e o recalculo legado REAL, nao uma reimplementacao dos seus
totais. O resultado completo e confrontado com o candidato atual para IDs numero
1, texto "1", "001", UUID e hifen, em devolucoes parciais e integrais.

O oraculo adapta explicitamente a representacao versionada do snapshot e confere
as provas novamente usando o codigo anterior sobre o estado final esperado.
Isso e necessario porque o fingerprint agora cobre o Estoque recalculado antes
do commit. Nenhum campo e simplesmente ignorado no comparativo final: quantidades,
pecas, snapshots, movimentos, referencias, historicos, auditorias, vinculos,
assinaturas, provas e campos futuros sao comparados integralmente.

A equivalencia e com o efeito operacional do legado APOS o recalculo, nao com
o candidato antigo sabidamente incorreto. A assinatura da intencao de devolucao
nao e alterada. Os fingerprints de estado acompanham a correcao e a representacao
v2, como esperado. A correcao de colisao numerica/textual na compatibilidade nao
reproduz a associacao incorreta do legado.

## Validacao e limites de registro

`validarMaterializacaoEstoqueTexto` e um componente puro no preparador existente:
confere reservado/disponivel contra a regra compartilhada por referencias tipadas.
E usado no candidato antes das provas e fica disponivel para composicao futura.
Retorna `validacaoGlobalPendente:true`; nao autoriza commit ou publicacao.

Nenhuma regra de `financial-command-registry.mjs` foi removida ou afrouxada.
As 187 declaracoes financeiras e as 7 de validacao de catalogos mantiveram os
hashes anteriores. A cadeia nativa da autoridade continua exigindo replay antes
da idempotencia, comprovado tambem com adulteracao igual da raiz e do ultimo
snapshot historico.

Um cenario com AR e AP validas tambem conferiu os quatro nucleos financeiros
antes/depois do retorno: receber, pagar, classificacoes e conciliacoes. Contas,
centavos, evidencias e financeiro da locacao permaneceram exatamente iguais.

Registro da devolucao continua BLOQUEADO. A composicao global entre o ledger
causal e todos os campos da raiz operacional, mais Financeiro e Transporte,
ainda nao esta fechada. O ledger atual reconstrui compromissos; o componente
novo confere sua materializacao, mas nao substitui a validacao integral das
evidencias de reserva/cancelamento. Remover a restricao do perfil financeiro
seria insuficiente. Os quatro comandos de Transporte e oito financeiros seguem
nos mesmos ensaios restritos. Lote 3 nao encerrado.

## Testes realmente executados

Evidencias novas fora do Git: `../_external-tests/indexeddb-return-recalculation-20261030`.
Os relatorios novos de regressao usam esse diretorio, preservando o conteudo das
evidencias anteriores. Nao somar execucoes intermediarias.

| Suite | Aprovados | Reprovados |
| --- | ---: | ---: |
| Correcao, equivalencia completa e adversariais | 32 | 0 |
| Devolucao completa em IndexedDB nativo | 11 | 0 |
| Concorrencia reserva x devolucao no ledger / IndexedDB | 1 | 0 |
| Identidade afetada | 39 | 0 |
| Ledger/candidato afetado | 36 | 0 |
| Transporte/dominio afetado | 16 | 0 |
| Transporte/Financeiro nativo afetado | 21 | 0 |
| Total | 156 | 0 |

As regressoes foram repetidas porque a extracao mudou a normalizacao de reserva,
os conjuntos compartilhados e o construtor; nao houve repeticao de auditoria geral.
Os testes antigos que pressupunham o candidato com cache incorreto nao foram
usados como oraculo de equivalencia v2; foram substituidos pela referencia real
do legado apos recalculo.

Cobertura: 1/4 e 0/5, parciais sucessivas, avaria, periodos distintos,
indisponibilidade/inconsistencia anterior, IDs tipados, locacoes compartilhando
equipamento, dados futuros e pecas alheias, recuperacao de v1 comprovado,
checkpoint adulterado/ausente, recusa de Proxy antes de traps e funcao sem leitura
do relogio corrente. A comparacao com o ledger confirmou pendente/reservado=1.

No Chromium/IndexedDB real: um commit e um conflito entre duas abas devolvendo,
repeticao por recibo apos outra devolucao, rollback integral dos stores,
recuperacao por novo cliente apos resposta perdida, revogacao apos preparo,
historico adulterado sem novas escritas e console sem excecoes.

Reserva x devolucao concorrentes foram exercitadas no descritor de ensaio do
ledger, NAO como um comando de reserva registrado no aplicativo. A devolucao
completa foi testada no descritor sintetico existente, sem alegar validacao
global comercial. Nenhum desses testes ativa botoes ou importa dados reais.

## Arquivos e caches

Alterados nesta correcao:
- assets/js/core/domain-services.js
- assets/js/modules/estoque.js
- assets/js/core/transaction-services.js
- assets/js/core/operational-return-planner.mjs
- assets/js/core/operational-return.generated.mjs
- assets/js/core/operational-context.generated.mjs
- assets/js/core/operational-stock-read.generated.mjs
- index.html
- docs/INDEXEDDB_LOTE3_INTEGRACAO_OPERACIONAL.md (adendo)
- Este documento novo.

Caches: Domain Services 12.14; Transaction Services 2.64; Estoque 2.10.
Ordem original mantida: dominio antes do executor, ambos antes do Estoque.
Os modulos ESM inativos nao foram adicionados ao index.

node --check dos sete JavaScripts e git diff --check aprovados. Extracao AST
verificada por SHA-256, sem execucao de executores completos dentro do IndexedDB:
- Retorno (32): `309ae5c4b9481f32b77ad62783b5e66f8c6759193a9539196a36c4e28f84bf24`.
- Contexto (29): `524e05ba54efc2f737787e00d92edf40a7640726b318066d1375a93a251b3f7a`.
- Leitores (32): `59bf0425bb7fe9727d9a684d5a96a9e6609a78c4016624fd0de150c49ddbf16f`.
- Financeiro preservado (187): `1e9a1932f5b081dc11736f793f23942d37c7785d806184338160e71c8d0d01ae`.

## Revisao dirigida, riscos e Git

Falha concreta corrigida e comprovada antes/depois. Nenhum novo P0/P1 comprovado
no escopo testado; nao se declara integridade global de historicos desconhecidos.
Permanecem os bloqueios de composicao global acima. A copia defensiva tem custo
de memoria/replay a medir antes da ativacao (risco potencial, nao falha comprovada).

main/HEAD/origin/main permanecem em `8688d827fb338a0c7582a2cbe37ea12c464cc8cb`.
Ha 15 arquivos rastreados modificados acumulados: foram acrescentados dominio e
Estoque aos 13 anteriores. Diff rastreado acumulado: 2094 insercoes e 1170 exclusoes.
Modulos/documentos nao rastreados e todos os trabalhos anteriores preservados.
Sem git add, commit, push, reset, ativacao, publicacao ou acesso a dados reais.
Desktop, POCs, dq, patches e 7A nao foram alterados ou desbloqueados.
