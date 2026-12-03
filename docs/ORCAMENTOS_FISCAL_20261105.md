# Orcamentos: revisao fiscal e correcoes locais

Data da consulta: 2026-11-05. Escopo: simulacao gerencial, formulario e PDFs.
Nao constitui apuracao tributaria, parecer juridico, emissor fiscal ou homologacao
contabil. Nenhum regime, aliquota municipal ou cadastro real foi presumido.

## Resultado implementado

O catalogo identifica ISS, PIS, COFINS, IRPJ, CSLL, INSS, IRRF, ICMS, CBS, IBS e
DAS, sem preencher percentuais. Cada linha admite natureza (tributo, retencao,
encargo ou informativo), incidencia, base, classificacao abrangida, percentual,
responsavel tributario, regime, fundamento, fonte, vigencia e conferencia declarada.
Uma fonte selecionada e uma caixa de conferencia NAO autenticam um contador.

Ja estavam corretos: classificacao separada de locacao pura e estruturas 3.05;
valores padrao sem aliquota presumida; custos reais externos; materiais proprios
sem custo ficticio; mao de obra opcional; depreciação gerencial unica no fechamento;
separacao entre documentos internos e comerciais. Essas regras foram preservadas.

Falhas corrigidas nesta entrega:

- Linhas genericas nao identificavam regime, incidencia, fonte e validade.
- Bases amplas permitiam ISS sobre locacao pura ou ICMS sobre qualquer material.
- IRPJ/CSLL podiam usar faturamento como se fosse base contabil de lucro.
- INSS patronal podia ser confundido com tributo sobre o preco; IRRF com despesa.
- Liquido previsto subtraia tributos estimados em vez das retencoes de recebimento.
- Faltavam controles de duplicidade DAS/componentes e de bases sobrepostas.
- CBS/IBS de teste podiam virar despesa adicional sem tratar dispensa/compensacao.
- Metadados de regras eram perdidos ao coletar o formulario.
- A pendencia fiscal podia ser exibida como custo ausente ou resultado completo.
- Fechamentos v2 anteriores precisavam de preservacao explicita ao usar o novo
  calculo fiscal v3, inclusive nas previas de documentos.

## Contratos e limites por tributo

| Tributo | Tratamento implementado | Confirmacao necessaria |
| --- | --- | --- |
| ISS | Impede percentual acima de 5%; impede base que inclua locacao pura separada; permite escopo por natureza fiscal; pede fundamento municipal | Municipio competente, item/codigo, aliquota, retencao e eventuais excecoes; abaixo de 2% permanece pendente |
| PIS/COFINS | Estimativas individualizadas, regime e vigencia; impede continuidade automatica da regra em 2027 fora do Simples | Regime cumulativo/nao cumulativo, exclusoes, creditos, retencoes e transicao |
| IRPJ/CSLL | Tributo exige base manual contabil, presumida ou rateio da apuracao; nao usa margem gerencial como lucro tributavel | Periodo, base, adicional, ajustes e criterio documentado de rateio |
| INSS | Retencao separada do preco e do resultado; hipotese previdenciaria explicita; contribuicao patronal exige base de folha | Cessao de mao de obra/empreitada, contrato, excecoes, CPRB e responsabilidade |
| IRRF | Natureza retencao, sem nova despesa gerencial automatica | Natureza do pagamento, tomador, regime, dispensas e base |
| ICMS | Base de venda especifica ou operacao manual fundamentada; nao generaliza locacao/frete | Mercadoria, industrializacao, UF, transporte intermunicipal/interestadual e documento |
| CBS/IBS | 2026 separa destaque informativo, dispensa declarada e recolhimento/compensacao informado; nao presume aliquota de 2027 | Obrigacoes acessorias, regime, creditos, incidencia e regra vigente |
| DAS | Impede aplicacao em regime incompativel e duplicidade de componentes, salvo apuracao separada declarada | RBT12, anexo, segregacao, aliquota efetiva e tributos fora do DAS |

Nao incidencia nao e isencao geral da empresa. Omissao de regras continua gerando
pendencia, mesmo quando o valor calculado seja zero. Estimativas manuais sem
conferencia permanecem identificadas como provisorias, nao como imposto apurado.
Compensacao de 2026 e um valor declarado da simulacao: nao gera credito contabil,
pagamento ou compensacao fiscal real. Creditos e retencoes nao devem ser deduzidos
novamente de outra linha sem conciliacao contabil.

## Naturezas operacionais

Locacao pura exige separacao comprovada dos servicos e nao se confunde com cessao
de andaimes, palcos, coberturas e estruturas temporarias do item 3.05. Montagem,
desmontagem, servicos tecnicos, mao de obra, frete/logistica, impressao, venda,
terceirizacao e ART/projetos conservam suas classificacoes existentes. A escolha
de uma classificacao nao determina automaticamente todos os tributos.

O item 3.05 tem regra territorial especifica. Nao foi cadastrada aliquota de
Campinas: codigo, legislacao municipal vigente e responsabilidade devem ser
confirmados. Tabelas municipais antigas nao comprovam aliquota de 2026.

Tributo de fornecedor pode ser identificado como responsabilidade de terceiro,
sem adicionar imposto proprio. O custo real contratado continua considerado.
Impressao e frete podem exigir enquadramentos diferentes conforme o contrato;
nao se presume ISS ou ICMS apenas pelo nome da linha.

## Bases, calculos e exemplos sinteticos

- Recebimento liquido = comercial - retencoes.
- Receita apos tributos = comercial - tributos estimados (indicador distinto).
- Resultado antes da depreciacao = comercial - custos reais - tributos - encargos.
- Depreciacao gerencial = 20% do resultado positivo anterior; zero se nao positivo.
- Resultado gerencial = resultado anterior - depreciacao. Nao e lucro contabil.
- Desconto condicional nao reduz automaticamente base comercial de tributo.
- Rateio proporcional exige desconto incondicional explicitamente confirmado.
- Base manual permite documentar deducoes legais especificas, sem inferi-las.
- Calculos monetarios usam centavos e limites seguros; campos futuros preservados.

Valores/percentuais seguintes sao exclusivamente testes, NAO aliquotas da MTZ:

| Cenario | Antes | Depois |
| --- | --- | --- |
| Comercial 1.000, tributo 30, retencao 15, sem custos | Liquido projetado 970, confundido com receita apos tributos | Recebimento 985; receita apos tributos 970; resultado gerencial 776 |
| ISS configurado como 11% sobre 1.000 | Linha generica podia calcular 110 | Recusado; nao confundir com retencao previdenciaria |
| IRPJ 15% configurado sobre faturamento 1.000 | Podia calcular 150 sem base contabil | Recusado; base contabil/rateio deve ser informada. Base sintetica 100 resulta em 15 |
| CBS 2026 0,9% sobre 1.000 com dispensa declarada | Poderia somar despesa de 9 | Destaque informativo 9; despesa zero nessa simulacao |

Comercial 1.000, custo externo real 400 e tributo hipotetico 30: resultado antes
da depreciacao 570; depreciacao 114; resultado 456. Retencao de 15 reduz caixa
para 985, sem reduzir novamente o resultado 456.

## Fontes oficiais consultadas

- ISS, lista 3.05, territorio e limites: [LC 116/2003](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm).
- Locacao pura e contratos mistos: [STF, Sumula Vinculante 31 e precedentes](https://portal.stf.jus.br/jurisprudencia/sumariosumulas.asp?base=26&sumula=1286).
- Previdenciario: [IN RFB 2110/2022, arts. 110 a 114](https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=126687).
- Apuracao IRPJ/CSLL: [IN RFB 1700/2017](https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=81268) e [orientacao IRPJ/RFB](https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/tributos/IRPJ).
- PIS: [Lei 10.637/2002](https://www2.camara.leg.br/legin/fed/lei/2002/lei-10637-30-dezembro-2002-491384-normaatualizada-pl.html).
- COFINS e retencoes de contribuicoes: [Lei 10.833/2003](https://www2.camara.leg.br/legin/fed/lei/2003/lei-10833-29-dezembro-2003-497045-normaatualizada-pl.html).
- Simples: [Resolucao CGSN 140/2018, arts. 21 e 22](https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278).
- IRRF: [Manual RFB](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/manuais/irrf/mafon-2025.pdf).
- ICMS paulista: [Lei 6.374/1989](https://www.al.sp.gov.br/repositorio/legislacao/lei/1989/compilacao-lei-6374-01.03.1989.html).
- Transicao: [LC 214/2025 atualizada](https://www2.camara.leg.br/legin/fed/leicom/2025/leicomplementar-214-16-janeiro-2025-796905-normaatualizada-pl.html), [orientacao oficial CBS](https://www.gov.br/pgfn/pt-br/cidadania-tributaria/por-assunto/cbs/cbs-contribuicao-sobre-bens-e-servicos) e [Decreto 12.955/2026, reproducao oficial TSE](https://sintse.tse.jus.br/documentos/2026/Abr/30/diario-oficial-da-uniao-secao-1/decreto-no-12-955-de-29-de-abril-de-2026-regulamenta-a-contribuicao-social-sobre-bens-e-servicos-cbs).

Regras de transicao nao extinguem evidencias/creditos historicos. O bloqueio de
PIS/COFINS em competencia 2027 exige revisao explicita; nao afirma que todo
recebimento de origem anterior deixa de ter obrigacoes residuais.

## Testes e preservacao

- 46 verificacoes novas fiscais/adversariais/PDF/responsividade: aprovadas.
- 31 regressões gerenciais e de interface: aprovadas.
- 58 regressões do executor legado de conversao: aprovadas.
- 2 verificacoes do registro inativo (37 comandos e console): aprovadas.
- Total final: 137 aprovadas, zero reprovadas.
- Primeiras rodadas do novo harness tiveram dois erros de preparacao (seletor do
  detalhe do item e coleta com validacao cadastral sem fixture completa); corrigidos
  no harness, sem relaxar expectativas comerciais ou fiscais.
- 115 declaracoes comerciais compartilhadas: SHA-256 inalterado.
- Tres arquivos do piloto Clientes/Tipos e dez arquivos protegidos (dq + patches):
  SHA-256 inalterado. Demais alteracoes rastreadas preexistentes preservadas.
- node --check e git diff --check aprovados; warnings CRLF nao sao falhas.
- Capturas reais Chromium: 1440 e 390 pixels; nenhum controle fiscal fora da tela.

Evidencias sinteticas: ../_external-tests/orcamentos-fiscal-20261105, fora do repo.
Nenhuma expectativa antiga alterada. Nenhum dado real acessado.

## Arquivos, caches e limites indispensaveis

Aplicativo: assets/js/modules/propostas.js, assets/css/style.css e index.html.
Caches: Propostas 4.34, CSS 23.75. Documentacao: este arquivo.

IndexedDB e piloto permanecem inativos. Os 37 comandos continuam preservados;
seus contratos comerciais historicos nao foram modificados para aceitar este
novo fechamento. A futura persistencia do DTO fiscal v3 exigira validacao e
integracao explicitamente autorizadas, nao realizada nesta entrega.
Salvar legado e aprovacoes da 7A continuam bloqueados. Nao houve escrita real,
commit, push ou publicacao. Nao se afirma funcionalidade de salvamento concluida.

A contabilidade precisa confirmar regime por empresa/emitente e competencia,
RBT12/anexo quando aplicavel, CNAEs/objetos contratuais, codigo e municipio ISS,
aliquotas, bases/deducoes, retencoes e responsaveis, apuracao IRPJ/CSLL, folha,
ICMS e tratamento CBS/IBS. Nao ha autenticacao forte de contador nesta interface.
O catalogo auxilia a conferencia; nao e motor fiscal exaustivo nem pronto para
apuracao automatica de todas as empresas brasileiras.

Git ao encerrar: main na base 8688d827fb338a0c7582a2cbe37ea12c464cc8cb;
17 arquivos rastreados modificados acumulados, nenhum staged; trabalho local
anterior e arquivos nao rastreados preservados.
