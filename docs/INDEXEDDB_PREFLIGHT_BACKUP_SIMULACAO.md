# Preflight, backup independente e simulacao - 2026-11-05

Implementacao INATIVA. Nao foi incluida no index.html, nao abre storage, nao
busca nuvem e nao modifica abas, formulas, escritores ou bases reais.
Orcamentos, reservas legadas e 7A continuam nos mesmos bloqueios.

## Contratos

Modulo: assets/js/core/migration-preflight.mjs.

- inspecionarOrigemMigracaoTexto(textoOriginal, opcoesTexto): diagnostico de
  estrutura, versao, identidades, vinculos e perfil usando validadores existentes.
- exportarBackupMigracaoTexto(textoOriginal, opcoesTexto): produz um arquivo JSON
  de backup como texto; nao o grava nem envia. Copia integral do texto UTF-8.
- restaurarBackupMigracaoIsoladoTexto(backupTexto): verifica integridade e devolve
  SOMENTE a copia de texto original. Nunca ativa ou substitui banco.
- simularMigracaoTexto(textoOriginal, opcoesTexto): backup verificado, comparacao
  de todos os campos originais e construcao EM MEMORIA das cinco lojas.
- obterArtefatoSimulacaoTexto(resultado): extrai o artefato de um resultado
  legitimo por capacidade privada; uma copia/fabricacao do resultado e recusada.

Entradas externas sao textos primitivos; objetos, getters, proxies, planos
finais e coercoes nao sao aceitos. As opcoes contem exatamente fonte,
dataReferencia (YYYY-MM-DD) e criadoEm (ISO). A data e metadado do ensaio,
nao prova de identidade/aprovacao.

Todas as respostas mantem gravado:false, publicado:false e, quando pertinente,
migracaoAutorizada:false. Nao existe metodo de importacao definitiva/ativacao.
O identificador derivado do hash pertence a SIMULACAO, nao identifica empresa
nem substitui a identidade duravel do futuro corte.

## Fontes e formatos identificados

| Fonte declarada explicitamente | Contrato observado | Tratamento |
| --- | --- | --- |
| localStorage:mtzBackup | Raiz JSON de storage.js | Inspecionar copia fornecida; nunca ler automaticamente |
| localStorage:mtzBackupEmergencia | Raiz com data/versao; pode faltar ultimaEdicao | Backup preservado; faltar revisao bloqueia simulacao |
| localStorage:mtzBackupAutomatico | Mesmo formato de emergencia | Mesmo tratamento, sem recuperar automaticamente |
| arquivo_json | JSON baixado ou copia legada | Versao e perfil verificados, sem migradores automaticos |
| copia_nuvem | Copia ja obtida externamente | Mesmo exame; sem token, rede ou acesso a backup real |
| Envelope dados | Extracao prevista em migradores antigos | Identificado e arquivado; dry-run bloqueado ate contrato explicito |
| Raiz e dados simultaneos | Formato ambiguo | Nunca escolher silenciosamente uma origem |

Rotulos reconhecidos para simulacao: 12 e 12.0 ate 12.6, ainda sujeitos a todos
os validadores do perfil. SCHEMA_VERSION_V12 observado em migrations.js: 12.6.
Outros rotulos 12.x, esquemas antigos, futuros, revisoes ausentes ou
config.schemaVersion contraditorio sao bloqueados. Nao se invoca a migracao
legada para tentar tornar a base aceitavel.

O contrato de arquivo e JSON UTF-8 estrito, ate 10 MiB de origem, sujeito
tambem ao limite de tamanho do codec/envelope. Outras codificacoes, BOM,
JSON malformado, chaves duplicadas, numeros inseguros e excesso de profundidade
nao sao normalizados silenciosamente. O arquivo original nao e tocado.

## Perfil e validacao

O preflight usa decodificarTextoEstrito, a estrutura da autoridade, identidade
operacional, ledger sem reserva, validadores de Propostas/Tipos, Financeiro,
Transporte e cadastro ja existentes. Nao substitui formulas nem recria saldos.

Referencias sao exatas e tipadas. Nao ha associacao por nome. Contagens usam
colecoes conhecidas; somas de campos documentais em centavos usam BigInt e
saem como texto decimal, nao como nova regra de saldo.

A unica transformacao simulada e a compatibilidade ja prevista no codec:
acrescentar categoriasFinanceiras, centrosCusto e encargosFinanceiros vazios
quando ausentes. Todos os demais campos sao comparados integralmente.
Propriedades especiais e extensoes futuras sao preservadas.

Colecoes 7A, usuarios/checklists/modelos fora dos perfis, retornos/reservas
historicas sem origem suficiente, inconsistencias monetarias, IDs duplicados,
referencias quebradas e ambiguidades bloqueiam o dry-run. O preflight nao
apaga dados para enquadrar a origem em um perfil.

Uma raiz com eventos nativos de Propostas/cadastros ou conversoes exige o
journal original. O teste gera uma conversao legitima pelo gateway e comprova
que apenas seu snapshot nao pode gerar um genesis ficticio. O backup restaura
o texto integral, mas nao pretende reconstruir os recibos nativos omitidos.
Uma futura transferencia de banco nativo precisa incluir e validar o journal.

Compatibilidade de formato NAO autentica procedencia nem prova que um arquivo
parcial escolhido pelo operador e a copia mais recente. A migracao real continua
bloqueada ate continuidade, exclusao de escritores e origem confiavel.

## Backup e restauracao isolada

Formato mtz-preflight-backup-v1:

- texto original exato, incluindo espacos, CRLF e campos futuros;
- fonte, codificacao, versao e revisao legada quando disponiveis;
- contagens e resumo documental em centavos;
- SHA-256 dos bytes da origem e da representacao canonica;
- SHA-256 do manifesto;
- sensivel:true, journalIncluido:false e escopo texto-origem-exato-nao-banco-ativo.

A verificacao reconstroi o manifesto a partir do payload e compara todos os
campos, alem dos hashes. Divergencia de contagens, versao, payload ou manifesto
nao e aceita nem se apenas o hash do manifesto for recalculado.

Hashes detectam corrupcao e inconsistencias; NAO sao assinatura contra um
administrador que substitua payload e todos os hashes. Nao ha criptografia
de backup ou comprovacao de autenticidade nesta fase. Conferir o hash esperado
em copia/manifesto independente antes de futura restauracao definitiva.

O modulo nao coleta gToken, sessao ou outras chaves do navegador. Campos
conhecidos de credencial dentro da origem bloqueiam a exportacao, em vez de
remover dados silenciosamente. Isso nao e DLP universal. O backup integral
contem necessariamente os dados pessoais do negocio e deve ser armazenado
com acesso restrito; os relatorios nao ecoam valores de cadastros, IDs ou segredos.
Nenhum arquivo real foi inspecionado.

Os testes gravam um backup sintetico fora do IndexedDB em
_external-tests/migration-preflight-20261105/synthetic-backups e o reabrem
para restauracao isolada, conferindo os bytes completos.

## Cinco stores e evidencias

O artefato inclui raiz, historico, auditoria, recibos e controle, com revisao
zero e identidade de ENSAIO. Nao e entrada confiavel de commit do aplicativo.
O modulo nunca chama IndexedDB, localStorage, renderizacao, sincronizacao ou fetch.

Somente o harness cria bancos descartaveis em origem local temporaria e nomes
mtz-idb-fundacao-lote1-teste-interdominios-preflight-*. Compara as cinco lojas
em memoria com o genesis realmente confirmado pelo gateway nativo. Isso testa
o contrato sem importar para banco ativo nem autorizar migracao definitiva.

Resultados finais: 33 testes Node e 18 verificacoes em navegador/IndexedDB real,
sem reprova. Incluem:

- base vazia, pequena, Financeiro/Estoque, IDs tipados e campos futuros;
- historico nativo de Orcamentos e conversao real sem journal: recusa segura;
- backup em arquivo independente, restauracao exata e adulteracoes;
- falhas em cada store, abertura, preparacao, aborto apos sucesso do request
  de recibo e revogacao de permissao;
- zero escrita parcial, repeticao apos falha e recuperacao de resposta perdida;
- controle/baseId divergente, snapshots ambiguos e resultados fabricados;
- ausencia de I/O pelo preflight/dry-run e preservacao das bases de teste.

Artefatos externos: unit-results.json, browser-results.json, authority-boundaries.json,
AUTHORITY_BOUNDARIES.md e scripts de reproducao. Nao foram repetidas suites
historicas sem relacao; os validadores existentes nao foram modificados.

## Desempenho

Cinco amostras por perfil em Chrome local headless. Mediana/p95 em ms:

| Perfil sintetico | Bytes de origem | Preflight | Dry-run completo |
| --- | --- | --- | --- |
| Vazio | 670 | 1 / 1 | 1 / 2 |
| Financeiro e Estoque | 32651 | 22 / 23 | 26 / 27 |

Dry-run inclui preflight, backup/hashes, verificacao de restauracao, comparacao
de campos e construcao de stores. Nao inclui disco, upload, replay de journal
nativo longo ou publicacao de UI. Nao usar esses numeros para contradizer o
benchmark anterior de 50 operacoes pesadas (~3,8 s leitura e ~7,9 s comando).
A validacao global e a canonicalizacao devem ser medidas em uma copia de perfil
representativo antes de ativar dados pesados. Nao houve otimizacao de seguranca.

## Corte unico proposto, ainda nao executado

Lista exata com arquivo/funcao/linha em AUTHORITY_BOUNDARIES.md e JSON externo:
40 chamadas diretas a salvarLocal, 85 pontos de persistencia/publicacao e
22 callers de executores legados. Os hashes dos 16 arquivos rastreados conferem
com o inventario da auditoria anterior.

1. Congelar a copia da origem e verificar backups independentes e preflight.
2. Definir baseId duravel, epoca e revisao, diferentes da identidade de simulacao.
3. Antes do primeiro commit real, impedir escrita antiga e mutacao previa de
   memoria: salvarLocal, persistirSnapshotLocalConfirmavel, aplicarDadosSistema,
   sync, importacao, restauro, bootstrap, auditoria e mutadores de render.
4. Conectar somente os comandos certificados do piloto; demais escritores
   ficam read-only ou explicitamente bloqueados antes de alterar estado.
5. Publicar uma vez apos commit e revalidar base/epoca/revisao; falha preserva
   draft e recibo, exige recuperacao e nao cai para localStorage.
6. Abas antigas nao sao revogadas por flag/BroadcastChannel. A nova autoridade
   ignora chaves antigas; nenhum sync pode reimporta-las. Isolar/proteger o
   destino remoto com protocolo antes de religar a nuvem.
7. Antes de escrita nova, abandonar tentativa preserva o original. Depois de
   escrita nova, reversao mantem IndexedDB e build compativel/read-only; nunca
   restaura automaticamente o JSON pre-corte.

37 comandos preparados nao significam 37 escritores de abas migrados. Aprovacoes
7A continuam bloqueadas por identidade/autoridade. Salvar de Orcamentos e reserva
legada seguem bloqueados. Catalogos financeiros/criacao de AR e demais comandos
nao certificados nao sao criados por esta implementacao.

## Decisao e proximo passo

Preparacao aprovada para os formatos/perfis sinteticos descritos. Migracao real,
restauracao definitiva e ativacao permanecem BLOQUEADAS. Nao houve corte.

Proxima acao minima, mediante autorizacao: implementar e testar a barreira
unica de escritores/publicacao em modo ainda inativo, com formularios em draft,
recibos recuperaveis e ensaios de callbacks/abas antigas. So depois escolher
um piloto de Clientes/Tipos com dados de perfil comprovado. Importacao de base
real ou transferencia de journal nativo exige autorizacao e certificacao especificas.
