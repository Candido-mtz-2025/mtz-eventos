# Cadeia administrativa AP - Lote 2 inativo

Data: 2026-10-30. Somente ensaios sinteticos; sem ativacao ou publicacao.

## Causa e contrato real

O reconciliador de reclassificacoes recusava qualquer operacao administrativa
posterior porque nao reconstruia a situacao e as parcelas anteriores ao evento.
Remover a recusa isoladamente publicaria um retrato incorreto; cancelamento nao
e estorno nem quitação.

O legado efetivamente suporta quatro acoes:

| Acao | Efeito permitido |
| --- | --- |
| alterar_vencimento_conta_pagar | altera vencimento de uma parcela ativa com saldo, atualiza situacao financeira e timestamp |
| cancelar_parcela_conta_pagar | marca uma parcela ativa como cancelada, exigindo outra parcela aberta com saldo |
| cancelar_conta_pagar | marca conta e todas as parcelas ativas como canceladas, exigindo saldo documental positivo |
| encerrar_conta_pagar | marca conta e todas as parcelas ativas como encerradas, sem inventar quitacao |

Nenhuma dessas acoes cria pagamento, recebimento, estorno ou conta. Pago, saldo,
original e previsto documentais sao preservados; classificacao e seus snapshots
nao sao alterados. Depois de pagamento parcial ainda pode haver cancelamento;
apos quitacao cancelar e recusado. Encerrar tambem pode preservar saldo pendente.
Reativacao NAO existe nesse contrato e nao foi implementada.

## Correcao compartilhada

O loop anterior de `validarOperacoesAdministrativasContaPagar` foi extraido para
`reconstruirEstadosAdministrativosContaPagar`. A validacao completa usa seu
resultado final; o reconciliador historico usa o mesmo loop com um limite
temporal exclusivo, materializando o estado imediatamente anterior ao evento.
Nao ha segundo motor de calculo nem I/O no replay.

O prefixo inclui situacao administrativa da conta, parcelas, vencimentos, saldo,
pago, situacao financeira determinada pelo ultimo evento e timestamps. As listas
de pagamentos, estornos, operacoes administrativas e historicos sao filtradas em
COPIAS internas para o mesmo limite. Preservam-se os demais campos e anexos. A
reclassificacao continua sendo comparada a seu retrato assinado, nunca a uma
conta atual cancelada/encerrada ou a nomes atuais de catalogos.

`bloqueioTransicaoAdministrativaPagar` compartilha as condicoes ja existentes no
executor com a verificacao das transicoes reconstruidas. A integridade exige:

- predecessores, datas, referencias e assinatura administrativa reconciliados;
- escopo de conta cobrindo exatamente todas as parcelas e na ordem do contrato;
- ausencia de alteracao oculta de vencimento por cancelamento/encerramento;
- vencimento inicial consistente com a evidencia de criacao disponivel;
- testemunhos administrativos sem registros primarios orfaos, nulos ou duplicados;
- operacao, historico e copias de parcela/locacao no conteiner autoritativo tipado;
- valor previsto documental igual ao original, inclusive quando houver administracao.

O reconciliador existente conserva as provas das classificacoes anteriores e
materializa os catalogos no instante correto. Renomeacoes posteriores nao sao
aplicadas retroativamente. Dados incompletos ou contraditorios exigem recuperacao
sem alterar a raiz para encaixar a evidencia.

## Reproducao e equivalencia

Antes: reclassificar e cancelar confirmavam, mas repetir a reclassificacao
retornava OPERACAO_REQUER_RECUPERACAO; o gate global recusava a raiz.
Depois: a mesma raiz passa, a repeticao retorna OPERACAO_JA_CONCLUIDA e nenhum
novo efeito e gerado. Evidencias antes/depois preservadas em
../_external-tests/indexeddb-admin-ap-20261030/repro-before.json e repro-after.json.

Compararam-se registros completos, snapshots persistidos e efeitos dos executores
legados, nao somente totais. A referencia imediata foi preservada em
transaction-services-before.js do harness novo. Para a sequencia de duas
reclassificacoes intercaladas com vencimento foi usado tambem o legado preservado
antes do gate historico de 2026-10-29: a mitigacao imediatamente anterior bloqueava
essa segunda reclassificacao. Nao se ajustou o validador para acomodar o bloqueio.

Os testes de localizacao de evidencias usam instrumentacao privada SOMENTE na VM
sintetica para isolar a verificacao do conteiner. Isso nao adiciona API ao app.
Os mocks de I/O existem apenas no harness legado. O browser usa IndexedDB nativo,
duas abas e contexto descartavel com rede restrita a loopback. O relogio e
controlado para comparar timestamps; a persistencia IndexedDB nao e simulada.

## Resultados

| Suite focal | Aprovados | Reprovados |
| --- | ---: | ---: |
| Cadeia administrativa, equivalencia, identidades e adulteracoes | 39 | 0 |
| IndexedDB real: raiz com administracao, historico, concorrencia e rollback | 15 | 0 |
| Regressao da cadeia de reclassificacoes/pagamentos | 34 | 0 |
| Regressao dos oito comandos e dos gates compartilhados | 96 | 0 |
| Total sem somar reexecucoes | 184 | 0 |

As regressoes sao diretamente afetadas: todo validador AP usa o replay
administrativo, inclusive quando ainda nao existem operacoes administrativas.
Nao se repetiram suites gerais, testes visuais ou POCs Desktop. Relatorios antigos
foram preservados; os novos ficam em ../_external-tests/indexeddb-admin-ap-20261030/.

No browser foram verificados pagamento posterior a alterar vencimento e os quatro
reconhecimentos monetarios historicos depois de cancelamento/encerramento. Nenhum
recibo, revisao, auditoria ou chamada de mutacao dos stores e gerado apenas pelo
reconhecimento. Confirmados conflito de revisao entre abas, rollback dos quatro
stores monetarios (controle preservado), recuperacao apos resposta perdida e
ausencia de excecoes. Nao foi registrado comando administrativo novo no gateway.

## Decisao e limites

A dependencia administrativa autorizada esta resolvida nas quatro transicoes
existentes. Nao foi comprovado outro caminho administrativo incompativel no escopo
exercitado nem novo P0/P1 remanescente. Reativacao continua indisponivel por nao
ser uma operacao legada. O escopo financeiro do Lote 2 fica concluido para os oito
comandos no perfil sintetico restrito; isso NAO aprova importacao de bases completas.

Continuam faltando a composicao/validacao dos dominios dos lotes seguintes:
propostas/conversoes, estoque/operacao, transportes/checklists/usuarios e encargos.
O gate de ensaio recusa esses perfis nao integrados e locacoes fora do perfil
financeiro comprovado. A futura ativacao exige ainda corte unico de autoridade,
migracao explicita, protecao frente a clientes antigos e sincronizacao remota.
Nenhuma dessas garantias foi implementada neste pedido. Lote 3 requer autorizacao
separada e nao foi iniciado. Orcamentos, reservas e 7A permanecem bloqueados.

Historicos sem prova suficiente continuam recusados, sem inferencia por nome ou
correcao automatica. Replay completo tem custo crescente e nao houve benchmark
de escala. Identidade local e hashes de evidencias nao sao autenticacao comercial
nem prova criptografica contra administrador local. A persistencia localStorage
legada nao adquiriu garantias novas de concorrencia entre abas.

## Arquivos, cache e Git

Alterados: transaction-services.js, financial-command-registry.mjs,
financial-kernels.generated.mjs e index.html (somente cache 2.60 -> 2.61).
Criado este documento; testes novos permanecem fora do repositorio do aplicativo.
O artefato financeiro tem 187 declaracoes conferidas contra a fonte por SHA-256:
1e9a1932f5b081dc11736f793f23942d37c7785d806184338160e71c8d0d01ae.
O espelho de catalogos nao mudou. node --check, gerador --check e git diff --check
aprovados. Sem alteracoes em codec, autoridade, persistencia, permissoes ou Desktop.

HEAD/main/origin/main: 8688d827fb338a0c7582a2cbe37ea12c464cc8cb.
As 13 alteracoes rastreadas anteriores continuam presentes. Diff acumulado
rastreado: 1739 insercoes e 937 exclusoes. Nada staged. Nenhum dado real foi usado
ou alterado. Sem git add, commit, push ou publicacao. dq e os nove patches
permaneceram fechados e intocados.
