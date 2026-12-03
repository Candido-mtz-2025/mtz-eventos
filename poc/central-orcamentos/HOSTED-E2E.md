# Homologacao online automatizada

Rode somente no servico de homologacao do Render, com empresas e contas de
teste. O roteiro verifica o marcador da interface, as empresas A/B do seed,
as permissoes e o acesso de cada conta antes de usar suas funcoes. Nao roda no
build, no start nem em deploy. Nao cria contas nem solicita recuperacao.

No diretorio `poc/central-orcamentos`, instale as dependencias de desenvolvimento
com `npm ci` e o navegador com `npx playwright install chromium`. Tambem e
possivel apontar `MTZ_CHROME` para um Chromium ja instalado. Defina
`MTZ_HML_ORIGIN` com a origem HTTPS nativa do servico de homologacao (`onrender.com`),
sem caminho, parametros ou credenciais.

Injete o JSON de contas por `MTZ_HML_CREDENTIALS_JSON`, com o gerenciador de
segredos do executor, ou entregue-o ao stdin via um prompt seguro. A estrutura
e um objeto com as chaves `A1`, `A2` e `B1`; cada chave presente contem apenas
`email` e `password`. Omita chaves para as quais nao ha credencial disponivel.
Uma falha individual nao impede os cenarios independentes. Nao coloque os
valores em argumentos, historico, arquivos do repo, logs ou chat.

```sh
npm run test:hosted -- --read-only
npm run test:hosted -- --write-synthetic
```

- `--read-only` testa sessao, vinculos, interface, leitura e isolamento sem
  enviar nenhum comando de gravacao de orcamento.
- `--write-synthetic` exige autorizacao para gravar na homologacao. Cria um
  orcamento rotulado `TESTE AUTOMATIZADO`, testa a edicao compartilhada e a
  concorrencia. Nao apaga o registro depois. Nao repete um comando que falhou.
- `MTZ_HML_SCREENSHOTS=yes` e opcional e captura apenas a secao de itens do
  orcamento sintetico criado pelo roteiro, nunca a pagina de login.

Os resultados ficam em `reports/hosted-e2e/` (ignorado pelo Git). Nao ha
cookies, tokens, senhas, corpos de requisicoes, snapshots SQL, HAR ou traces
Playwright no relatorio. Para gravacoes, ele captura status, codigo conhecido,
horario UTC e `X-Request-Id`. Em concorrencia, registra os identificadores
sinteticos, consulta os recibos mesmo se houver HTTP 503 e confere a revisao
resultante. Procure o mesmo `requestId` nos logs do Render para ver a etapa e
o SQLSTATE. Um `503` sem recibo nao comprova, por si so, que foi timeout de lock.

Nao ha CI agendado. Uma rotina autorizada pode injetar as credenciais de teste
pela entrada padrao ou pelo ambiente seguro, sem prompts a cada execucao.
