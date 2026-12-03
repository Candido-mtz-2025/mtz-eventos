# Orcamentos: parametros e fechamento gerencial

## Entrega

Alteracoes no modulo existente `assets/js/modules/propostas.js`, em `index.html`
e no CSS existente. Nenhuma arquitetura/persistencia nova. Caches Propostas 4.33
e CSS 23.74. Salvar legado continua bloqueado, IndexedDB inativo, sem publicacao.

Parametros: dialogo central, grupos comerciais/fiscais separados, INSS agrupado
com fiscal e politicas antigas de custos recolhidas. IDs e funcoes existentes
preservados. Fechamento comercial: custos reais, tributos, encargos, resultado
antes da depreciacao, depreciacao e resultado/margem gerenciais separados.
Resumo lateral redundante oculto nas etapas comercial/revisao.

## Regras da simulacao atual (versao explicita 2)

- Valor unitario do material e PRECO comercial, nao custo de aluguel interno.
- Material proprio: nenhum percentual ficticio de custo de locacao. Custo manual
  real declarado continua possivel e entra uma vez.
- Terceirizado: custo real total informado, sem multiplicar novamente por periodo
  ou quantidade. Misto: quantidades proprias/externas separadas, soma validada.
- Custo externo nao informado continua pendente mesmo ao repetir o calculo. O
  painel nao apresenta resultado parcial como completo.
- Montagem/desmontagem e equipe interna opcionais; a opcao exclui os respectivos
  valores comerciais e o custo da equipe. Linhas de servico adicionadas explicitamente
  na composicao continuam sendo escolhas comerciais independentes.
- Honorarios integram o preco; encargos estimados por item integram o preco uma
  vez e a provisao de despesa uma vez. Retencao INSS nao integra o preco.
- Desconto aplicado uma vez, limitado ao valor comercial; acrescimo uma vez.
- Tributos e encargos internos sao deduzidos uma vez do resultado. Retencoes sao
  mostradas separadamente no caixa e nao viram uma segunda despesa.
- Depreciacao gerencial = 20% de max(0, receita comercial - custos reais - tributos
  - encargos). Aplicada UMA vez no fechamento, nunca por item.
- Resultado = resultado anterior - depreciacao. Margem = resultado / receita
  comercial. Nao e lucro contabil nem apuracao tributaria.

Campos de custos totais manuais foram rotulados como ADICIONAIS, fora dos itens,
para nao induzir repeticao do custo ja declarado em uma linha.

Os valores monetarios sao reconciliados em centavos, com produtos percentuais
inteiros BigInt e limites seguros. A simulacao recusa overflow, composicao mista
invalida, base manual/aliquota ausentes e tributos duplicados. Nao soma fiscal
agregado com tributos individualizados. Nao presume ISS ou qualquer aliquota.

## Fiscal e PDF

Linhas individualizadas: nome, natureza (tributo/retencao/encargo), base comercial,
materiais, base NFS-e estimada ou base manual, percentual e valor. Incidencia,
base, enquadramento, creditos e aliquotas dependem de validacao fiscal externa.
Marcar o perfil administrativo nao autentica contador.

O tratamento de retencoes aqui e uma simulacao comercial, nao uma afirmacao de
compensabilidade para qualquer regime. Referencia para a necessidade de distinguir
antecipacao de imposto de despesa e validar o caso aplicavel: [Manual IRRF da
Receita Federal](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/manuais/irrf/mafon-2025.pdf).

PDF comercial nao recebe custos internos, depreciacao, resultado ou margem.
Pode discriminar retencoes e valor a receber. PDF interno recebe a abertura do
fechamento e a tabela de bases/percentuais/valores. A geracao HTML foi testada;
nao se afirma validacao de impressora fisica ou emissao de nota fiscal oficial.

## Historico e infraestrutura preservados

As 115 declaracoes do nucleo comercial gerado permanecem iguais por SHA-256.
Os 37 comandos transacionais existentes continuam certificados somente para os
perfis anteriores e inativos; nao foram alterados para aceitar a simulacao v2.
Os novos calculos pertencem ao formulario/apresentacao do modulo existente.
Salvar continua bloqueado: nao se criou caminho alternativo para persistir v2.

Proposta antiga abre com calculo historico; a nova simulacao exige a acao explicita
"Simular com regras gerenciais atuais". PDF/lista preservam os valores financeiros
salvos e resumos fiscais existentes. O fechamento de simulacao v2 e transportado
como snapshot da apresentacao, sem recalcular historicos por configuracao global.
Nenhum dado real foi alterado ou migrado. Piloto Clientes/Tipos, dq, nove patches
e demais alteracoes locais foram preservados.

## Exemplos sinteticos

| Caso | Receita | Custos reais | Tributos | Encargos | Antes da depreciacao | Depreciacao | Resultado |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Material proprio | 1.000,00 | 0,00 | 0,00 | 0,00 | 1.000,00 | 200,00 | 800,00 |
| Terceirizado | 1.000,00 | 400,00 | 100,00 | 50,00 | 450,00 | 90,00 | 360,00 |
| Misto (6 proprias/4 externas) | 1.000,00 | 200,00 | 0,00 | 0,00 | 800,00 | 160,00 | 640,00 |
| Prejuizo | 1.000,00 | 1.100,00 | 0,00 | 0,00 | -100,00 | 0,00 | -100,00 |

As aliquotas dos exemplos sao exclusivamente entradas sinteticas, nao padroes fiscais.
Retencao de 30,00 reduz caixa de 1.000,00 para 970,00, sem reduzir novamente o
resultado ja calculado apos os tributos devidos.

## Validacao

91 verificacoes aprovadas, zero reprovacoes finais: 31 de calculos/UI/PDF,
58 regressoes de conversao e 2 de preservacao do registro de 37 comandos.
Adicionalmente: 115 hashes comerciais, sintaxe e git diff --check aprovados.
Houve falhas intermediarias de montagem do harness e uma divergencia real de
apresentacao historica, corrigidas antes da rodada final, sem reduzir expectativas.

Playwright usou Chromium temporario, dados sinteticos e a marcacao/CSS reais,
em 1440x1000 e 390x844. As fontes/icones externos do aplicativo nao foram
certificados para funcionamento offline. Capturas/resultados e harness estao em
`_external-tests/orcamentos-gerencial-20261105`, na pasta pai do repositorio.

Pendencias indispensaveis: validacao fiscal das configuracoes reais; o salvamento
legado permanece deliberadamente bloqueado conforme solicitado. Nao houve
ativacao da persistencia, integracao de pilotos, commit, push ou publicacao.
