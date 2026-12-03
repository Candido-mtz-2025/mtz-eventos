# Fronteira de escrita e publicacao visual (inativa)

## Decisao

Infraestrutura preparada e ensaiada, NAO ativada. Piloto real de Clientes/Tipos
BLOQUEADO ate o corte de todos os escritores e da sincronizacao ser demonstrado.
Os 37 comandos certificados permanecem exclusivamente em ensaios sinteticos.
Orcamentos, reservas pelo atalho legado e 7A continuam com seus bloqueios.

## Arquivos e contrato

- `assets/js/core/write-authority-boundary.mjs`: fachada assincrona de ensaio;
  cria e guarda o gateway por uma fabrica privada, sem expor entradas/importacao.
- `state.js`: porta de bootstrap de uso unico, politica privada de escrita,
  bloqueio de setters/publicacao legada e selagem recursiva da raiz.
- `storage.js`: guardas antes dos efeitos de `salvarLocal`,
  `persistirSnapshotLocalConfirmavel`, `aplicarDadosSistema` e `sincronizar`.
- `state-adapter.js`: recusa publicacao legada antes de consumir autorizacoes e
  bloqueia atualizacao indireta do metadado de sincronizacao.
- `index.html`: apenas caches. Nao carrega a fachada nem instala sua politica.

Sem instalacao da fronteira, a politica permanece no comportamento legado atual.
Instalada, ausencia de lease ou erro da politica recusa escrita. O bootstrap
futuro deve instalar a politica ANTES dos escritores e selar a raiz e seus aliases
antes de disponibilizar o perfil transacional. A porta de publicacao retornada
fica privada do bootstrap; nao pertence a formularios ou handlers de eventos.
Nao se trata de autenticacao contra JavaScript malicioso da mesma origem.

### Modos e coordenacao

A selecao e persistida no banco auxiliar `<banco-de-ensaio>-fronteira`, em um
unico registro contendo protocolo, identidade/epoca canonica e modo. Nao guarda
snapshots, recibos ou outro journal. A raiz e os cinco stores existentes continuam
sendo a unica autoridade dos dados transacionais.

Um Web Lock exclusivo por nome de banco cobre leitura da selecao, comando,
reconciliacao e publicacao sincrona. Selecoes usam o mesmo lock. Identidades
divergentes, registro malformado, modo ausente, falha de IndexedDB e ausencia de
Web Locks falham fechados, sem escolher localStorage. O lock coordena abas da
MESMA origem e perfil de navegador, nao empresas em computadores distintos.

Somente o controle privado de ENSAIO pode selecionar LEGADO e depois
TRANSACIONAL; retorno a LEGADO e recusado. Registro ausente nao pode ser recriado
apos revisoes confirmadas. Isso NAO e o protocolo definitivo de migracao/ativacao:
nao ha corte atomico instalado entre o namespace legado e os bancos reais.

LEGADO concede uma lease apenas durante um callback sincrono. Escritores async
nao migrados sao recusados; tarefas agendadas perdem a lease. O retorno
`ESCRITOR_LEGADO_EXECUTADO` NAO e recibo nem comprovacao de persistencia. Nao
transforma localStorage em armazenamento transacional e nao corrige seus demais
callers. TRANSACIONAL nao concede essa lease e admite somente comandos da lista
certificada do gateway, com revisao, permissao disponivel e entrada privada.

### Publicacao visual

`cliente.executar` recebe EXATAMENTE `{operacaoId,tipo,revisaoEsperada,dadosTexto}`.
O DTO de cada comando continua sujeito aos validadores concretos. Nenhum plano,
snapshot final ou evidencia financeira vem do formulario como autoridade.

1. O futuro handler mantem o draft separado e indica andamento enquanto aguarda
   a Promise; nao troca a raiz nem exibe sucesso antecipadamente.
2. A fachada verifica modo, prepara a entrada privada e consulta o recibo.
3. Somente `OPERACAO_NAO_ENCONTRADA` permite executar a operacao solicitada.
4. Excecao por resposta perdida provoca consulta pela MESMA entrada/id. A API
   `recuperar` apenas consulta, nunca executa uma operacao ausente.
5. Resultado confirmado e seguido por leitura que revalida a cadeia inteira,
   identidade, permissoes e revisao. O callback sincrono recebe a raiz confirmada
   congelada, metadados e recibo; nao recebe o candidato especulativo.
6. Revisoes visuais nunca retrocedem. Repeticao de uma revisao ja publicada nao
   gera segunda publicacao. `atualizar` permite observar commits de outra aba.
7. Falha do publicador retorna `ESTADO_CONFIRMADO_REQUER_RECUPERACAO`, sem
   sucesso visual. Depois de restaurar a porta visual, `recuperar` consulta o
   mesmo recibo e pode publicar sem outra escrita.

Reconhecimento historico continua distinto de commit, sem publicacao nova. O
callback visual nao e confirmacao de exportacao, download ou publicacao do site.
Esta fase nao instala handlers reais nem notificacoes de sucesso nas abas.

## Inventario e bloqueios reais

Matriz reproduzivel externa:
`_external-tests/write-boundary-20261105/writer-matrix.json` e `WRITER_MATRIX.md`
(na pasta pai do repositorio). Contem as 40 chamadas a salvarLocal e os 22 callers
de executores, funcao, linha atual, acionadores estaticos, mutacoes observadas,
comando correspondente quando comprovado e efeitos visuais antes/depois.
Callbacks anonimos e aliases nao equivalem a botoes certificados em execucao.
As 62 chamadas NAO sao 62 operacoes independentes nem 62 handlers migrados.

Continuam exigindo tratamento integrado:

- Checklist, modelos, criacao direta de locacao/peca, importacao, restauracao,
  arquivamento, configuracao geral e limpeza de auditoria sem comando integral.
- Render/cadastros e Estoque podem criar Geral implicitamente; recalc de Estoque,
  inicializacao de Propostas e auditoria podem mutar objetos por aliases.
- Handlers atuais podem alterar memoria/renderizar antes de salvar ou ignorar
  false. As guardas impedem a persistencia, mas nao convertem esses handlers em
  drafts transacionais. Raiz congelada faz esses caminhos falharem; nao os torna
  funcionalidades migradas.
- Abas antigas NAO obedecem a guardas novas. O teste demonstra que setItem bruto
  na chave antiga continua possivel. A fachada nao le essa chave, portanto tal
  escrita nao substitui sua raiz IndexedDB, mas isso NAO revoga o cliente antigo.
- O sincronizador remoto e importadores existentes nao foram migrados. Nao se
  pode permitir que reintroduzam JSON antigo ou compartilhem destino remoto sem
  rejeicao de protocolo/epoca ou isolamento demonstrado.

Nao ha monkey patch de localStorage, SQL, DOM ou executores no aplicativo.
Instrumentacao de falhas por prototype existe apenas no harness sintetico.

## Validacao e limites

Ensaios: 25 verificacoes Chromium/IndexedDB/Web Locks (duas abas reais), 10 de
guardas reais em contexto isolado, 33 preflight, 18 dry-run/native, 28 regressao
interdominios, 58 legado de conversao: 172 aprovadas, zero reprovacoes finais.
Resultados brutos e scripts estao em `_external-tests/write-boundary-20261105`.
As primeiras tentativas do harness tiveram problemas de roteamento/argumento/
caminho, corrigidos sem alterar expectativas dos testes antigos.

Cobertura: conflito, idempotencia, cinco stores preservados em aborto,
recuperacao, falha visual pos-commit, modo inconsistente, marcador ausente,
permissoes revogadas, IDs tipados e recusa de chamadas indiretas. Nao inclui
certificacao de todos os botoes reais, todas as bases legadas ou corte remoto.

Nao ha garantia contra administrador local/XSS alterando IndexedDB, selecao ou
codigo da mesma origem. Identidade do ator continua com as limitacoes locais
existentes; isso NAO desbloqueia aprovacoes segregadas da 7A.

A consulta de recibo e a releitura integral adicionam custo de replay. Nao ha
cache paralelo; desempenho em bases grandes continua sendo limite conhecido.
Estes ensaios nao certificam latencia nem capacidade para uso comercial.

## Proxima acao minima (exige autorizacao)

Preparar bootstrap de piloto controlado de Clientes/Tipos, com drafts e portas
privadas; demais escritores/readers mutantes em modo somente leitura. Antes de
ativar: backup independente, origem/epoca verificadas, namespace legado ignorado
sem reimportacao automatica, sincronizacao remota bloqueada/isolada, teste com aba
de build antigo e recuperacao interrompida. Nenhum fallback automatico depois do
primeiro commit transacional. As permissoes e os perfis devem ser revalidados.

Caches: State 12.12; Storage 12.21; State Adapter 2.21. Propostas 4.32,
Transaction Services 2.69 e os demais caches permanecem inalterados.
