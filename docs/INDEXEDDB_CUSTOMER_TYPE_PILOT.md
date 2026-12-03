# Clientes e Tipos: piloto INATIVO com drafts

## Decisao e escopo

Preparado somente para host sintetico isolado. NAO integrado ao index, abas,
sincronizador, importadores ou dados existentes. O piloto real continua BLOQUEADO.
O gateway conserva os 37 comandos certificados; esta fachada admite apenas seis.
Nao foi criado outro banco de dados de negocio, journal ou motor cadastral.

Arquivos novos:

- `assets/js/core/customer-type-pilot.mjs`: bootstrap, drafts privados e fachada.
- `assets/js/render/customer-type-pilot-form.mjs`: adaptador opt-in de formulario
  e projecao de selecoes, com os campos/prefixos dos formularios atuais.

Nenhum script existente foi alterado. Nao ha nova entrada em index.html ou cache
a incrementar. Caches permanecem State 12.12, Storage 12.21, State Adapter 2.21,
Propostas 4.32 e Transaction Services 2.69.

## Handlers reais examinados

| Caminho | Efeito atual antes da persistencia | Efeitos posteriores | Tratamento do ensaio |
| --- | --- | --- | --- |
| clientes.js: salvarLocador | Le DOM, valida, gera timestamp/id e push em locadores | salvarLocal sem conferir retorno, renderTudo, foco, sync, limpa formulario e sucesso | Draft + cliente.cadastrar.v1; ID novo do bootstrap |
| clientes.js: abrirEditarLocador | Resolve referencia tipada e preenche modal; sem gravacao | Abre modal | Abre draft independente na revisao confirmada |
| clientes.js: salvarEdicaoLocador | Object.assign no cliente global | Salva sem confirmar retorno, renderiza, sync, log e sucesso | cliente.editar.v1 com referencia tipada; campos futuros reconstruidos na autoridade |
| tipos.js: salvarTipo | Valida nome, timestamp/id e push em tipos | Salva, renderiza, sync e sucesso sem confirmar retorno | tipo.cadastrar.v1 |
| tipos.js: abrirEditarTipo | Resolve referencia tipada; preenche modal sem gravacao | Abre modal | Draft de edicao |
| tipos.js: salvarEdicaoTipo | Muta nome/desc globais | Salva, renderiza, sync e sucesso sem confirmar retorno | tipo.editar.v1 |
| shared-actions.js: removerItem | Confirmacao; substitui colecao, log legado; Tipos ainda usa comparacao frouxa na selecao auxiliar | Salva, renderiza, sync e sucesso | cliente.excluir.v1/tipo.excluir.v1 com referencias exatas e bloqueio de vinculos |
| render/cadastros.js/updateSelects e Estoque/Geral implicito | Podem criar Geral ao atualizar dependencias | Raiz mutavel, sem comando cadastral explicito | NAO carregados; projecao nova nao cria categorias |

O ensaio NAO chama esses escritores nem renderTudo. Sua descricao nao certifica
todos os handlers ou os torna transacionais. Os bloqueios existentes do legado
permanecem inalterados. Nao se adicionou inativacao: exclusao fisica so ocorre
quando o comando existente prova ausencia de referencias impeditivas.

## Bootstrap privado

`criarPilotoCadastrosDeEnsaio` exige contrato `cadastros-piloto-v1`, flag de ensaio,
nome de banco de ensaio, identidade/epoca validada e origem de ledger certificada
pelos validadores existentes. Recebe capacidades privadas para instalar a guarda,
renderizar e consultar as permissoes disponiveis. Nao sao argumentos de formulario.

A fabrica monta internamente o gateway e a fronteira existentes. O gateway nao e
entregue a eventos da interface. A lista admitida e:

- cliente.cadastrar.v1, cliente.editar.v1, cliente.excluir.v1.
- tipo.cadastrar.v1, tipo.editar.v1, tipo.excluir.v1.

Mesmo `tipo.garantir_geral.v1` nao e executado implicitamente por este perfil.
Financeiro, Estoque, Transporte, Orcamentos, importacao e selecao de autoridade
nao estao expostos. A identidade do ator continua limitada as garantias locais
existentes; nao e autenticacao comercial verificavel nem desbloqueia a 7A.

Antes de abrir formularios, instala a politica e sela a raiz/aliases do host.
`iniciar()` exige selecao TRANSACIONAL ja preparada EXPLICITAMENTE no ensaio;
nao seleciona modo, nao importa JSON e nao migra. A fronteira verifica selecao,
protocolo e identidade, e o gateway rele a raiz com validacao integral do journal.
Somente entao a porta privada publica o estado congelado e renderiza.

Falha deixa o piloto BLOQUEADO, sem escolher localStorage ou reinicializar dados.
Contrato de versao diferente e recusado antes de instalar a barreira. Raiz
adulterada e protocolo persistido futuro tambem bloqueiam, preservando evidencias.

## Drafts e comandos

`abrir` recebe texto JSON estrito com dominio, acao e referencia tipada quando
aplicavel. Retorna token opaco de WeakMap; tokens fabricados/de outro piloto nao
funcionam. A abertura rele estado confirmado e guarda sua revisao de origem.

`lerDraft` entrega copia congelada dos campos editaveis. `alterar` aceita somente
patches textuais da whitelist real dos formularios. Digitacao nao modifica raiz,
historico, recibos ou auditoria. `cancelar` descarta apenas o draft nao confirmado.

IDs novos derivam do operacaoId gerado uma unica vez no bootstrap (UUID criptografico
por padrao; colisao continua sendo recusada pela autoridade). A interface nao pode
escolher IDs novos, raiz final, revisao, assinatura, historico ou campos futuros.
Edicoes/exclusoes mantem o ID tipado autoritativo existente. A montagem e validacao
dos registros reutilizam os kernels cadastrais ja certificados, sem formulas novas.
Campos futuros do registro e de dadosFiscais permanecem na raiz, nao no DTO editavel.

Ao salvar, o pedido e fixado: operacaoId, tipo, revisao de origem e campos permitidos.
O gateway reconstrui o candidato na transacao existente. Estado pendente bloqueia
edicao/cancelamento do pedido. Apenas recibo valido e revisao visual reconciliada
permitem `SUCESSO_CONFIRMADO`. Nao existe salvarLocal ou sync no caminho novo.

Estados do draft: EDICAO, EM_ANDAMENTO, AGUARDANDO_RECUPERACAO, CONFIRMADO e
NAO_CONFIRMADO. Conflito nao causa merge/rebase/reenvio automatico. O draft antigo
fica disponivel para comparacao; a reabertura explicita usa a raiz mais recente.

`recuperar` apenas consulta o mesmo recibo. Se confirmado, reconstroi a visualizacao
sem gravar outra operacao. Se nao encontrado, mantem os campos do draft como
NAO_CONFIRMADO; o usuario pode descartar e reabrir/mesclar conscientemente. Nao ha
reenvio automatico nem perda silenciosa da edicao do outro operador.

## Adaptador visual restrito

`vincularFormularioPiloto` so aceita FORM marcado `data-mtz-piloto="sintetico-v1"`,
prefixo valido e sem handlers inline. Recusa segundo vinculo simultaneo. Eventos
input/change mexem apenas no draft; submit aguarda confirmacao; cancelar nao salva;
recuperar consulta recibo. Controles ficam suspensos enquanto pendentes, com estados
disabled originais preservados. Reabertura usa campos confirmados, nao aliases.

Os testes exercitam locNome, tipoNome, editLocNome e editTipoNome e seus campos.
Nao se trata de certificacao do layout completo das abas reais. Os controles reais
com onclick/handlers legados nao sao conectados por esta etapa.

`atualizarSelecoesPiloto`, chamada pelo publicador privado, usa textContent e
referencias tipadas em option.value. Preserva selecao exata quando existente, nao
associa por nome e nao cria Geral. Nenhum leitor/renderizador legado mutante e
usado. A projecao DOM por si so nao e uma prova de persistencia; sua autoridade
vem exclusivamente da porta privada pos-confirmacao do bootstrap.

Se renderizacao falhar depois do commit, nao se notifica sucesso; o piloto entra
em RECUPERACAO_VISUAL e consulta o recibo antes de qualquer tentativa posterior.
O banco confirmado nao e revertido por causa de falha da tela.

## Testes e evidencias

Scripts/resultados novos: `_external-tests/customer-type-pilot-20261105`, na pasta
pai do repositorio. Dados sinteticos em Chromium temporario/localhost, duas abas
reais e iframes isolados com state.js/storage.js reais. Nenhum perfil do cliente,
cloud, credencial ou JSON real foi utilizado.

Cobertura focal: CRUD, comparacao de raizes completas com kernels existentes,
anexos/campos futuros aninhados, IDs 1/"1"/"001"/UUID/hifen, vinculos impeditivos,
cancelamento, UI pendente, exclusao de DTO adulterado, bootstrap invalido,
concorrencia, rollback dos cinco stores, recibo, falha visual e permissao revogada.
Tambem tentativas de cadastro/exclusao por handlers legados reais, troca direta
da raiz, importacao/aplicacao de snapshot, sync durante comando e escrita bruta
na chave legada. Demais dominios foram comparados integralmente e preservados.

As regressoes focais reutilizam testes existentes sem reduzir expectativas e
redirecionam evidencias para esta pasta, preservando as anteriores.

Resultado final: 173 verificacoes aprovadas, zero reprovacoes. Composicao: 33 do
piloto, 26 cadastrais, 28 do gateway/interdominios, 25 da fronteira, 10 de guardas,
33 preflight/backup e 18 dry-run/IndexedDB nativo. As verificacoes de sintaxe e
Git sao adicionais a essa contagem. Nao se repetiu a suite legada de conversao,
pois nenhuma de suas fontes ou do aplicativo existente foi modificada.

## Limite de seguranca e protocolo de transicao

Web Locks coordenam participantes cooperantes na mesma origem/perfil. NAO revogam
codigo antigo. O teste de escrita bruta em localStorage continua conseguindo
gravar no namespace antigo; o novo bootstrap ignora essa chave, mas isso NAO
prova que abas antigas deixaram de operar ou que nao alcancam o backup remoto.

Um FORM com marcador de ensaio nao e isolamento contra scripts maliciosos da mesma
origem. O host deve carregar apenas a lista de modulos permitida. A verificacao
de handlers inline nao detecta todos os listeners externos. As guardas de raiz
impedem persistencia pela fronteira nova; nao transformam mensagens/efeitos de
handlers antigos em comportamento seguro. Nao carregar app.js, renderTudo,
sincronizador, importadores, restauradores nem escritores de outras abas no host.

Condicoes anteriores a qualquer autorizacao real:

1. Backup independente e preflight aprovados para a origem exata; preservar JSON,
   hash, identidade/epoca e journal, sem reconstruir provas ausentes.
2. Host versionado e isolado, bootstrap antes de qualquer handler; apenas Clientes
   e Tipos habilitados. Outras funcoes ficam sem escritores/carregadores mutantes.
3. Corte verificavel de clientes antigos. Contagem de abas por heartbeat/lock nao
   prova ausencia de versoes nao cooperantes. Sem essa prova, manter BLOQUEADO.
   Origem/namespace separados impedem sobrescrita direta da nova raiz, mas nao
   comprovam encerramento dos trabalhos antigos nem isolamento de cloud.
4. Sync remoto desligado ou destino/protocolo isolado e comprovado em etapa propria;
   nunca importar automaticamente a chave antiga apos o primeiro commit novo.
5. Ensaio interrompido de recuperacao e versoes divergentes, mantendo IndexedDB como
   fonte unica apos o corte. Rollback de build nao deve restaurar JSON pre-corte.
6. Nova autorizacao explicita antes de qualquer migracao/ativacao. Esta fabrica
   continua limitada aos nomes de banco e identidades de ENSAIO.

Decisao: preparado nos perfis sinteticos testados; ativacao real NAO LIBERADA.
Proxima acao minima e revisar/certificar o host e a condicao de corte com build
antigo, sem migrar dados ou ligar sincronizacao. Nao ha POC Desktop nova, licenca,
autenticacao nova ou frente Financeiro 7A nesta entrega.
