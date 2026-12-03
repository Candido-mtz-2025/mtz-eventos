# IndexedDB - Fase 1: fundacao INATIVA

Base: 8688d827fb338a0c7582a2cbe37ea12c464cc8cb.

O modulo `assets/js/core/indexeddb-authority.mjs` NAO esta no index.html.
Nao substitui localStorage, nao migra dados, nao publica estado global e nao
desbloqueia Salvar de Orcamentos ou a Etapa 7A. Importar o modulo nao abre banco.
Somente inicializacao explicita de um host confiavel pode emitir a entrada
inicial. Ler um banco vazio retorna NAO_INICIALIZADO, sem criar snapshot.

## Contrato e fronteiras

`criarAutoridadeIndexedDB` recebe configuracao PRIVILEGIADA do bootstrap:

- nomeBanco estavel e dedicado, prefixado por mtz-idb-fundacao-;
- validarSnapshot(textoJSON), obrigatorio e sincrono;
- comandos versionados, cada um com validar(dadosTexto) e
  aplicar(snapshotAutoritativoTexto, dadosTexto, contextoInterno);
- autorizar(tipo, dadosTexto), que devolve referencia estavel do ator ou null;
- indexedDB opcional exclusivamente para injecao de dependencias e testes.

Validadores e redutores devem ser puros, deterministicos e versionados. Nao
podem usar I/O, Date.now, aleatoriedade, Promises, objetos da UI nem gravar
estado externo. O contexto interno contem operacaoId, atorReferencia e timestamp
capturado pelo servico. Versoes historicas dos redutores precisam continuar
disponiveis enquanto houver comandos daquela versao na cadeia.

A configuracao NAO e uma entrada da interface. O host futuro deve manter essa
capacidade privada e expor somente comandos de dominio estritos. Nao registrar
um comando generico de substituicao de raiz para contornar a fronteira.

API emitida, congelada:

1. prepararInicializacao(operacaoId, snapshotTexto): valida JSON e o dominio,
   emite token opaco privado; somente para inicializacao explicita de base vazia.
2. prepararComando(operacaoId, tipo, revisaoEsperada, dadosTexto): recebe apenas
   primitivos, valida pelo esquema do comando e captura ator/assinatura.
3. executar(token): somente tokens desta fabrica; nao recebe snapshots da UI.
4. consultarResultado(token): busca recibo sem executar o comando.
5. ler(): devolve snapshotTexto e revisao atual somente apos leitura consistente.

Os tokens finais sao congelados e marcados em WeakMap privado. Marcas textuais,
Symbols, copia superficial, Proxy e token de outra fabrica nao sao aceitos.
JSON.parse e usado somente sobre texto primitivo; nunca JSON.stringify sobre
objetos fornecidos pela UI. Objetos arbitrarios nao sao inspecionados.

## Estrutura e transacao

Banco de formato 1, quatro object stores:

| Store | Chave | Conteudo |
| --- | --- | --- |
| raiz | chave = atual | revisao e snapshot JSON canonico completo |
| historico | revisao | comando, predecessora, ator, timestamp e snapshot posterior |
| auditoria | revisao | evidencia da mesma operacao, sem snapshot |
| recibos | operacaoId | assinatura canonica, revisao confirmada e evidencia |

A revisao inicial e 0. Comandos posteriores exigem a revisao anterior exata.
Data/ultimaEdicao do formato legado nao sao usados como compare-and-swap.
Nao ha coercoes de IDs. Arrays mantem ordem. Campos desconhecidos do snapshot,
inclusive propriedades proprias __proto__/constructor, sao preservados.
Numeros nao finitos ou inteiros nao seguros sao recusados, nao arredondados.
O validador estrutural reproduz as colecoes atuais; encargosFinanceiros e opcional
para bases anteriores a 7A. Bases ainda mais antigas exigem migracao validada
explicita ANTES da inicializacao; o modulo nao inventa colecoes ou vinculos.

Em uma unica transacao readwrite de escopo abrangendo os quatro stores:

1. Reler raiz, historico, auditoria e recibos do IndexedDB.
2. Reconciliar integralmente a cadeia, inclusive antes da idempotencia.
3. Comparar recibo por operacaoId e assinatura canonica integral.
4. Na ausencia de recibo, comparar revisao esperada com a raiz lida.
5. Executar o redutor interno sobre o snapshot autoritativo, validar o candidato
   e sua cadeia, revalidar autorizacao e gravar os quatro registros.
6. Retornar sucesso somente em transaction.oncomplete, nunca no sucesso de put.

A cadeia e reexecutada a partir do snapshot inicial com os redutores registrados.
Snapshot divergente, evidencia ausente/adicional ou cadeia incompatibilizada
exige recuperacao, sem novas gravacoes. A assinatura e uma representacao
canonica integral para igualdade, NAO uma assinatura digital de identidade.

Colisao de operacaoId retorna CONFLITO_OPERACAO_ID; revisao antiga retorna
CONFLITO_REVISAO. Uma repeticao legitima retorna o recibo original junto da raiz
ATUAL, inclusive depois de outras operacoes. Nunca publicar o estado antigo
como se fosse a raiz vigente. A UI futura deve esperar a Promise e a revisao.

Falhas de requests ou abort apos escrita enfileirada revertem os quatro stores.
Se a resposta ao chamador for perdida depois de commit, consultar/repetir o mesmo
comando recupera o recibo. Falha de renderizacao futura nao autoriza rollback
do banco nem regravacao de snapshot antigo.

Solicita durability=strict e bloqueia escrita se nao suportada. oncomplete e
a garantia logica do IndexedDB; nao e prova de resistencia absoluta a falha de
disco, hardware ou energia. Sem IndexedDB, sem esquema compativel ou sem abertura
confirmada, falha fechada: nao existe fallback de escrita para localStorage.

## Limites desta fase

- A autoridade atual do aplicativo continua sendo localStorage; o banco novo
  existe apenas nos testes sinteticos de origem/perfil descartaveis.
- Nenhum executor financeiro ou validador de dominio do aplicativo foi ligado
  ao modulo. O host de producao devera fornecer TODOS os validadores/regras
  pertinentes. Validacao estrutural sozinha nao comprova saldo financeiro.
- Os redutores dos testes modificam apenas cadastros sinteticos; nao demonstram
  integracao funcional das abas nem aprovacao da migracao financeira.
- A verificacao percorre e reexecuta toda a cadeia com snapshots completos.
  Antes de volumes reais, medir consumo/quota/tempo e definir checkpoints
  verificaveis sem descartar recibos ou enfraquecer reconciliacao.
- A recuperacao implementada e de RESULTADO DE COMANDO por recibo, nao restauracao
  de banco apagado/corrompido. Exportacao/restauracao atomica do envelope completo
  e continuidade da instalacao ainda pertencem a fase autorizada de migracao.
- Limpeza de dados da origem, eviccao do navegador e desinstalacao podem remover
  IndexedDB. Nao confundir banco ausente com instalacao nova automaticamente.
- Autorizar e uma capacidade local de teste/host, nao autenticacao comercial.
  Nao ha segregacao de aprovacao verificavel nem isolamento contra JavaScript
  malicioso da mesma origem ou administrador que reescreva todo o banco.
- Nomes de bancos nao sao isolamento seguro entre empresas. A 7A segue bloqueada.
- Serializacao vale para conexoes ao MESMO banco e origem/perfil. Nao coordena
  localStorage, outro banco, outro perfil, outro computador ou o backend remoto.
- Chrome Windows foi testado. Firefox/Safari, queda real de energia, falha fisica
  de disco, privacidade/quotas e grandes bases nao foram certificados.

## Inventario dos escritores a migrar

Levantamento direcionado das fontes atuais: 41 chamadas legadas a salvarLocal
em 13 arquivos, alem dos executores que usam persistencia confirmavel.
Todos gravam ou podem republicar a mesma raiz; uma colecao nao financeira
tambem pode sobrescrever propostas, recebimentos e locacoes mais recentes.

| Arquivo | Caminhos / chamadas legadas |
| --- | --- |
| core/storage.js | sincronizar carregar, restaurar emergencia/automatico, primeira instalacao e carga/migracao; 5 chamadas; gravacoes centrais em 450 e 1101 |
| core/transaction-services.js | reserva/devolucao, pecas, transporte, conversao proposta-cliente-locacao-transportes, Contas a Receber/Pagar, pagamentos, recebimentos, estornos, conciliacoes, reclassificacoes, administrativos, catalogos; varios pontos confirmaveis |
| core/state-adapter.js | dependencias de persistencia e publicacao; preservar fronteira privada e adaptar contrato assincrono |
| core/state.js | raiz global, referencia vigente e protecao apos publicacao; bloquear mutacoes fora de comandos |
| core/recovery-services.js | ativacao de snapshots recuperados e controle de confirmacao/publicacao |
| core/migrations.js | preparar snapshots internos; sem gravacao independente ou ativacao fora da fronteira |
| core/audit.js | limpeza administrativa de logs; 1 chamada; logs de operacao devem entrar no mesmo commit |
| modules/propostas.js | configuracao comercial, anexos, status, duplicacao, revisoes e exclusao; 8 chamadas; Salvar segue bloqueado |
| modules/clientes.js | cadastro e edicao; 2 chamadas |
| modules/tipos.js | cadastro e edicao; 2 chamadas; considerar criacao implicita de Geral por Estoque/renderizacao |
| modules/estoque.js | modelos e cadastros auxiliares; 3 chamadas; incluir estoque-destinacao transacional |
| modules/checklist.js | modelos, geracao, conclusao, reabertura e conferencia; 10 chamadas |
| modules/locacoes.js | 3 chamadas legadas e todos os chamadores transacionais relacionados |
| modules/transporte.js | caminho legado criarTransporteDaLocacao com persistir; 1 chamada, mesmo sem consumidor estatico atual |
| modules/shared-actions.js | exclusoes genericas; 1 chamada |
| modules/config.js | personalizacao/logo e configuracao; 1 chamada |
| modules/importacao.js | importacao de estoque/tipos; 1 chamada |
| modules/backup-tools.js | restauracao manual, arquivamento e manutencao; 3 chamadas |
| render/cadastros.js | criacao implicita em memoria de Geral, que pode entrar na proxima gravacao da raiz |
| render/contas-pagar.js e render/novas-abas.js | adaptar chamadores para aguardar novo contrato; sem modificar calculos financeiros aprovados |
| core/app.js, ui/eventos.js e index.html | bootstrap, versao minima, tratamento de comando pendente e cache/atualizacao na futura ativacao |

Filtros, tema, token Google e outras preferencias em chaves independentes nao
sao escritores da raiz. A sincronizacao dos DADOS esta em core/storage.js;
core/sync.js deve ser revisado apenas no que envolver sessao/contrato remoto,
sem confundir coordenacao de login com coordenacao de dados.

## Ativacao futura: impedir duas autoridades

Nada desta secao esta implementado ou autorizado automaticamente.

1. Definir comandos de todos os escritores acima e adaptar os chamadores para
   async/await. Nao transformar salvarLocal em fila que confirme depois do toast.
   Candidatos isolados devem existir antes de qualquer mutacao da raiz publicada.
2. Preparar em copia isolada a migracao do JSON completo: validar dominio,
   preservar original e hash, campos futuros, IDs, historico e anexos. Registrar
   metadados duraveis de instalacao/epoca/versao de autoridade e politica de falhas.
3. Exigir encerramento/atualizacao dos clientes legados. Um indicador em
   localStorage, BroadcastChannel ou Web Locks que versoes antigas ignorem
   NAO garante exclusao. A versao antiga nao pode continuar gravando na nuvem.
4. Desativar temporariamente sincronizacao bidirecional ate haver fencing de
   versao/epoca e operacoes condicionais no contrato remoto, ou separar um backup
   versionado imutavel. Nao presumir que Date.now resolve conflitos entre PCs.
5. Ativar a autoridade unica somente quando todos os escritores deste build
   usarem a fronteira, inclusive importacao, restauracao, boot e recuperacao.
   localStorage passa a ser original preservado/preferencia, nao espelho gravavel.
6. Nao operar com novas propostas em IndexedDB e financeiros em localStorage:
   a conversao altera cliente, proposta, locacao, transportes e evidencias juntas.
7. Reativar Orcamentos apos regressao dos comandos afetados, concorrencia real,
   idempotencia, falhas e atualizacao/carga. Preservar as regras das Etapas 1-6.
8. Rollback antes da ativacao pode manter a autoridade antiga intacta. Depois
   de novos commits, retornar ao JSON original perderia dados: exigir procedimento
   explicito de exportacao validada para versao compativel, nunca fallback automatico.
9. Projetar backup do envelope completo (revisao, cadeia, auditoria e recibos),
   nao apenas snapshot de dados. A nuvem real e as POCs Desktop permanecem intactas.

## Evidencias externas

Harness em ../_external-tests/indexeddb-fundacao-20261029, fora deste repositorio.
Executa Playwright/Chrome instalado, perfil descartavel, duas abas na mesma origem
loopback, rede externa bloqueada e somente dados sinteticos. results.json registra
os resultados e os 13 contadores individuais de traps. Sem novas dependencias.

Resultado final: 41 testes aprovados e zero reprovados em Chrome 149.0.7827.197.
Inclui duas abas com um commit/um conflito, dez comandos com um commit/nove
conflitos, idempotencia concorrente, colisao de payload/tipo, perda de resposta
e recarga, cadeias adulteradas, compatibilidade estrutural antiga, IDs tipados,
campos futuros, falhas de abertura/leitura/escrita e abort antes de oncomplete.
O teste de falha de commit injeta abort apos o sucesso do ultimo request;
nao simula uma falha fisica de disco ou corte real de energia.

node --check e git diff --check aprovados (avisos preexistentes LF/CRLF).
SHA-256 de 54 arquivos preexistentes conferidos antes/depois: nenhum alterado.
Isto inclui index.html, toda a persistencia existente e os dois modulos da 7A.
As suites historicas do aplicativo nao foram repetidas, pois seus bytes e
caminhos de execucao nao mudaram. Os testes usam apenas o modulo isolado.

O modulo nao recebe cache no index.html nesta fase, pois nao e carregado pelo app.
Nao houve commit, push, publicacao ou desbloqueio de Orcamentos/7A.
