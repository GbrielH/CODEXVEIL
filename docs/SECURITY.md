# Segurança e autorização

## API do Muse (2026-12-20)

- **Uma chave por pessoa, só para a própria conta.** A chave (`cvk_` + 48 caracteres de
  `crypto.getRandomValues`) aparece uma vez; o banco guarda só o SHA-256 e o prefixo. Ela não
  aparece em log, erro nem relatório; `failureMessage` não recebe a chave.
- **Sem segredo novo no site.** O site só tem a chave publicável. Em cada chamada,
  `api_key_begin` devolve um bilhete de 2 minutos; as consultas levam o bilhete no cabeçalho
  `x-codexveil-ticket`, e o gancho `api_pre_request` (`pgrst.db_pre_request`) troca a requisição
  para o papel `authenticated` com o `sub` do dono (o `authenticator` tem SET sobre esse papel).
  Daí em diante vale o **mesmo RLS** da tela: a chave faz o que o dono faria clicando, nada além.
- **Permissão por chave no banco**, não só no site: `api_scope_for` decide por tabela/função e
  método. Leitura pede `ler`; escrita só nas tabelas da permissão; funções só as da lista; tabelas
  `api_*`, `profiles`, `push_tokens` e `notifications` nunca são escritas pela chave. Quem usar o
  bilhete direto no PostgREST continua preso às mesmas regras.
- **Chave não mexe em chave:** as políticas de `api_keys` e `api_audit` exigem token sem
  `api_key_id` (sessão normal); o gancho também recusa escrita em `api_*`.
- **Somar permissão** (`add_api_key_scopes`): só pela sessão normal do dono, só em chave ativa e só soma. Com o
  bilhete da chave, a função recusa.
- **Permissão `livros` (2026-12-27):** as rotas `/livros` e `/regras` exigem `livros`, conferido no servidor do site. No banco, ler as
  tabelas de livros continua pedindo só `ler`, porque criar ficha e comprar veículo ou cromo já consultavam o livro com as chaves
  antigas. Quem decide **qual** livro e quais tipos de entrada a pessoa lê é a RLS, igual à tela: o jogador não recebe
  ameaças nem outras páginas do mestre, nem a contagem delas.
- **Quadro:** o vínculo de um balão com o personagem e o elenco da sessão são só do mestre. A Revelação criada a
  partir da fala leva o nome escrito e o texto, sem a foto nem o id.
- **Revogar e expirar valem na hora**, inclusive para bilhetes já emitidos (o `api_ticket_owner`
  confere a chave a cada requisição).
- **Isolamento:** id de outra conta responde 404 (o RLS não devolve a linha). Onde o dono é jogador,
  a chave age como jogador; a API ainda tira a Humanidade do Cyberpunk das fichas dos
  jogadores (o banco entrega a ficha inteira quando as fichas do grupo são visíveis, e só a tela
  escondia).
- **Abuso:** 300 chamadas/min e 20.000/dia por chave (429 com `Retry-After`), corpo de até 1 MB,
  até 20 chaves ativas por conta.
- **Requisição sem o cabeçalho** do bilhete passa direto pelo gancho (primeira linha), então o
  resto do Codexveil não muda. Teste ao vivo: `packages/database/test/live/muse-api.live.test.ts`.
- **Imagens (2026-12-21):** o Storage não passa pelo gancho e recebe a requisição como `anon`. Antes de
  cada envio ou leitura, a API pede ao banco, já como o dono, uma **licença para aquele arquivo**; as
  políticas do `campaign-media` para `anon` só aceitam o caminho licenciado para o bilhete do
  cabeçalho. Sem bilhete, ou com outro caminho, tudo é recusado. O tipo é conferido pelo conteúdo do
  arquivo (PNG, JPEG ou WebP), até 2 MB.
- **Humanidade do Cyberpunk (2026-12-21):** sai de toda resposta para jogador, inclusive do dono, e do
  que o Tomo recebe quando um jogador pergunta. **Limite conhecido:** a ficha aberta pelo próprio jogador
  no site e no app não mostra o número, mas ele está nos dados que a tela carrega.
- **Funções públicas executáveis por `anon`:** a regra continua "nenhuma", com quatro exceções da API,
  fixadas no teste `test/migrations.test.ts`: `api_key_begin` (quem chama ainda não tem sessão; ela
  só aceita uma chave válida e não revogada, e conta o limite), `api_pre_request` (o PostgREST roda o
  gancho antes de saber o papel), `api_ticket_owner` e `api_scope_for` (usadas pelo gancho; sem
  bilhete válido não devolvem dono nenhum). Nenhuma delas lê ou grava dado de jogo.
- **Desligar a API numa emergência**, sem migração: `alter role authenticator reset
pgrst.db_pre_request; notify pgrst, 'reload config';`. As chamadas com bilhete passam a cair como
  `anon` e o RLS recusa tudo; o resto do Codexveil segue igual.

## Humanidade e vídeos (2026-12-21)

- **Humanidade do Cyberpunk RED:** o número não chega mais ao navegador, ao app nem à chave do jogador.
  Fica em `character_secrets`, com RLS para o mestre. Um jogador que tente gravar outro valor na ficha não
  muda nada: o gatilho mantém o guardado. Coberto por `character-secrets.test.ts` e pelo teste ao vivo.
- **Vídeos (Cloudflare R2):** bucket privado `codexveil-videos`, sem endereço público. As chaves ficam só
  nas variáveis de servidor da Vercel e assinam endereços temporários: envio com método, tipo e tamanho
  exatos, reprodução por até 6 horas. O caminho do arquivo é escolhido pelo banco. Só o mestre envia, toca,
  controla, edita e apaga; o participante recebe só o endereço do vídeo em curso, depois de o banco conferir
  que ele é da campanha.
- **Limite de um endereço assinado:** quem está na campanha e assiste pode copiar o endereço e abrir o vídeo
  até ele vencer. O vídeo é feito para essa pessoa ver, então o risco foi aceito.
- **Dependências:** `pnpm audit` sem avisos. As correções ficam em `overrides` no `pnpm-workspace.yaml`.

## Vídeo no Quadro (2026-12-22)

- O card guarda só o id e o nome do vídeo. O quadro é do mestre, então o jogador não recebe nem o nome antes do play.
- Vídeo não vira Revelação: a API recusa `liberar` (422). O jogador só recebe o endereço temporário do que está tocando.
- Pela chave do Muse, enviar, tocar e apagar pedem a permissão `sessoes` e conta de mestre. A API recusa pôr no quadro um
  vídeo de outra campanha.

## Spotify da mesa (2026-12-22)

- Os tokens ficam só no servidor, cifrados com AES-256-GCM e presos à conta: uma linha copiada para outra pessoa não
  abre. A chave deriva de `SPOTIFY_CLIENT_SECRET`; trocar o segredo obriga todos a conectar de novo.
- O navegador, o app e a API do Muse nunca recebem token. A chave do Muse não alcança `spotify_accounts`.
- Permissões pedidas: tocar/pausar e ver o aparelho em uso. Nada de e-mail, biblioteca ou histórico.
- O retorno do Spotify confere um `state` guardado em cookie `httpOnly`, para ninguém ligar a própria conta à de outro.
- "Desconectar" apaga a linha inteira.

## Call (revisão de 2026-11-03)

A migração `20261102110000_call_security_hardening.sql` separa localizar uma sala de
acessar seu conteúdo. Convites e entradas em espera/recusadas podem ver apenas o necessário para o
próprio fluxo; participantes, transcrição e convites a terceiros exigem dono ou participante
aprovado. O vínculo posterior da sala aceita somente uma sessão da campanha da própria sala, e o
registro de uso dos Momentos deriva a campanha da sessão. Testes PGlite cobrem convite sem entrada,
espera/recusa e sessão/campanha incompatíveis. A migração `20261102120000` usa RPCs
`SECURITY DEFINER` que conferem o mestre e um índice parcial único para serializar a geração de
Momentos por sessão. As duas estão aplicadas em produção.

Não houve mudança de permissão em 2026-11-03. A cobertura PGlite passou a provar explicitamente
que um participante aprovado não consegue atualizar `call_rooms.transcription_enabled`; somente
`owner_id` o faz. O gatilho `fill_transcript_segment` volta a conferir no momento do `INSERT` que a
sala está ativa, a transcrição está ligada e `auth.uid()` é participante aprovado. Portanto, uma
retentativa atrasada depois de o dono desligar é recusada com `42501`, mesmo se o cliente ainda não
tiver recebido o evento Realtime.

A migração `20261103100000_call_presence_usage.sql` adiciona
`call_presence`. O RLS permite que uma pessoa autenticada leia somente as próprias sessões; não há
escrita direta, e as RPCs de início/heartbeat/fim conferem autoria, aprovação e sala ativa. O teste
PGlite prova que participante de outra sala não lê essas linhas. `call_usage_month()` expõe somente
o total global agregado do mês, sem identidade ou campanha. A rota web adiciona o limite do
servidor e entrega números exatos apenas a mestre/dono; jogadores recebem somente os booleanos de
95% e 100%. `LIVEKIT_MONTHLY_MINUTES` e as chaves LiveKit não entram em bundle público.

`20261103110000_call_transcript_retention.sql` aplica minimização de dados para LGPD: falas são
mantidas somente até 24 horas após `call_rooms.ended_at`; salas e Melhores Momentos permanecem. A
listagem de encerradas repete a autorização da transcrição (dono, participante aprovado ou mestre
da campanha) e retorna apenas metadados; o arquivo é montado localmente no navegador, sem Storage.
A RPC de limpeza não devolve dados e só consegue apagar falas que já cumpriram o prazo. O teste
PGlite confirma a retenção seletiva e que não participante não lê as falas preservadas. O modo
horário da Edge Function usa `CLEANUP_SECRET` e a chave de servidor, que não chegam aos clientes.

Na verificação de 2026-11-03, o histórico remoto já continha as migrações `20261103100000` e
`20261103110000`; esta rodada fez somente dry-run e consulta do histórico, sem aplicar ou reverter.

## Princípios

1. **O banco é a barreira de segurança.** Toda leitura e escrita passa pelo RLS do Postgres.
   Esconder botões na interface é só conveniência.
2. **Os clientes só usam a publishable key.** Web e mobile recusam iniciar se receberem uma
   chave secreta (`service_role` ou `sb_secret_…`), conforme
   `packages/database/src/config.ts` (com testes). Nenhum fluxo do app precisa da chave
   secreta.
3. **Não confiar em IDs do cliente.** O dono, o autor e o criador vêm de `auth.uid()` (defaults
   e gatilhos). Colunas de controle não têm GRANT de escrita. Trocar um UUID na URL ou na
   requisição só devolve "não encontrado".
4. **O papel pertence à participação na campanha** (`campaign_members.role`), nunca ao perfil.
5. **Segredos ficam em linhas ou tabelas que o jogador não pode ler**, em vez de colunas
   escondidas: `creature_gm_data`, blocos com `visibility = 'gm'`, sessões não publicadas.

## Funções de autorização (`private`)

| Função                         | Verdadeira quando o usuário atual…                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `is_campaign_member(c)`        | participa da campanha `c`                                                                   |
| `is_campaign_gm(c)`            | é mestre de `c` (mesmo arquivada, para leitura)                                             |
| `can_manage_campaign(c)`       | é mestre de `c` **e** `c` está ativa                                                        |
| `can_participate(c)`           | participa de `c` **e** `c` está ativa                                                       |
| `can_view_character(id)`       | é dono, ou é mestre da campanha, ou a campanha tem `party_sheets_visible`                   |
| `can_edit_character_sheet(id)` | é dono (se `players_can_edit_sheets`) ou mestre, em campanha ativa; sem campanha, só o dono |
| `can_edit_character_play(id)`  | é dono ou mestre, em campanha ativa (vida, recursos, condições, inventário)                 |

Elas são `SECURITY DEFINER` com `search_path = ''`, o que evita recursão de RLS e
sequestro de `search_path`. O esquema `private` não é exposto pela API.

## Matriz de acesso

| Recurso                             | Ler                                                                     | Criar / alterar / remover                                                                                                                                                    |
| ----------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Perfil                              | O próprio e o de quem divide campanha com você                          | Só o próprio (nome, bio e preferências; o avatar foi removido do produto)                                                                                                    |
| Campanha                            | Participantes                                                           | Criar: qualquer usuário (como dono). Alterar (inclusive as regras de criação): mestres, se ativa. Excluir, arquivar e transferir: só o dono                                  |
| Participantes                       | Participantes                                                           | Só por RPC: aceitar convite, remover (mestre; só o dono remove mestres), sair, alterar papel (dono)                                                                          |
| Convites                            | Mestres                                                                 | Mestres, em campanha ativa. Código, papel, usos e criador são definidos pelo banco                                                                                           |
| Personagem                          | Dono, mestres e o grupo (se `party_sheets_visible`)                     | Criar: o dono, que precisa ser **jogador** da campanha (mestres não criam nem vinculam personagens às próprias mesas). Ficha: `can_edit_character_sheet`. Excluir: só o dono |
| Vida, recursos, condições, itens    | Quem vê o personagem                                                    | `can_edit_character_play`                                                                                                                                                    |
| Habilidades e magias                | Quem vê o personagem                                                    | `can_edit_character_sheet`, ou o dono dentro da transação que cria o personagem (`is_character_being_created`)                                                               |
| Histórico                           | Quem vê o personagem                                                    | Inserir: `can_edit_character_play`, sempre em nome próprio. Imutável                                                                                                         |
| Cópias de segurança                 | Quem edita a ficha                                                      | Só por gatilho                                                                                                                                                               |
| NPCs e monstros (`creatures`)       | Mestres; jogadores só os revelados (`members`)                          | Mestres, em campanha ativa                                                                                                                                                   |
| Dados secretos (`creature_gm_data`) | **Só mestres**                                                          | Só mestres                                                                                                                                                                   |
| Sessões                             | Mestres; jogadores só as publicadas                                     | Mestres, em campanha ativa                                                                                                                                                   |
| Blocos de roteiro                   | Mestres; jogadores só os blocos `members` de sessões publicadas         | Mestres                                                                                                                                                                      |
| Cena, encontros e combatentes       | **Só mestres**                                                          | Só mestres                                                                                                                                                                   |
| Anotações                           | `members`: participantes. `gm`: mestres e o autor. `author`: só o autor | Criar e editar: o autor. Remover: o autor, ou um mestre se a nota for `members`                                                                                              |
| Planos                              | Usuários autenticados (o próprio plano)                                 | Só `service_role`                                                                                                                                                            |

Usuários anônimos (`anon`) só leem `rpg_systems`. Nenhuma outra tabela tem GRANT para `anon`.

## Convites

- O código tem 12 caracteres de um alfabeto de 32 símbolos (60 bits de aleatoriedade
  criptográfica). É gerado e regenerado pelo banco, e o cliente nunca o escolhe.
- A validade é de no máximo 30 dias, com limite de 1 a 50 usos ou ilimitado. Convites pessoais
  (`invited_email`) são sempre de uso único.
- `accept_campaign_invite` trava a linha do convite (`for update`), o que serializa aceites
  simultâneos e impede ultrapassar `max_uses`. Convites pessoais só valem para o **e-mail
  confirmado** da conta.
- A prévia só revela detalhes da campanha quando o convite é utilizável. Arquivar a campanha
  revoga os convites pendentes.

## Conteúdo secreto do mestre

- `gm_note` é obrigatoriamente `visibility = 'gm'` (restrição `CHECK`).
- Sessões não publicadas são invisíveis aos jogadores, incluindo os blocos públicos delas.
- O Realtime (Postgres Changes) aplica as mesmas policies a cada assinante. Os segredos não são
  publicados: `creature_gm_data` e `session_blocks` nem fazem parte da publicação, e a cena e o
  combate só chegam aos mestres. Uma assinatura sem o token do usuário cai no papel anônimo,
  que não tem acesso às tabelas: o Realtime recusa a assinatura (confirmado em produção em
  2026-10-17).
- As imagens de roteiro e de NPCs só podem ser lidas quando o registro que as referencia pode
  ser lido (veja Storage abaixo).

## Livros importados

O conteúdo de livros comerciais nunca vai para o código. Cada usuário importa os próprios livros
para `book_packs`/`book_entries`. O RLS (`private.can_read_book_pack`) libera a leitura só ao
dono e aos participantes das campanhas **do dono** que liberaram o livro nas regras de criação;
livros com importação incompleta (`is_ready = false`) ficam só para o dono. Só o dono importa
e remove o livro (`private.owns_book_pack`). Testado em `packages/database/test/rls/books.test.ts`.

**Conteúdo pronto não se edita pela API (2026-12-16):** livros idênticos dividem as mesmas entradas.
Por isso o cliente só insere entradas no próprio livro enquanto `is_ready = false`
(`private.can_import_book_entries`), não tem `update` nem `delete` em `book_entries` e não grava
`is_ready`, que só `finish_book_import` marca. Nem o dono da cópia guardada altera o que outra pessoa
lê. Testado com duas pessoas em `packages/database/test/rls/book-dedupe.test.ts`.

**Atualização automática (2026-12-16):**

- O arquivo original fica no bucket privado `book-sources`, em `{usuário}/{livro}.json`. Só o dono
  lê; outros mestres e a mesa não têm acesso, nem quando o livro está liberado na campanha.
- O reprocessamento usa a sessão do dono e o arquivo dele. O servidor não envia conteúdo de livro.
- A edição de cada livro fica em `private.book_editions`, sem acesso para nenhum usuário. O banco só a
  copia para quem já importou o livro e passa na conferência de conteúdo
  (`private.proves_book_ownership`); saber o id não basta. Só `service_role` e a conta de criador
  publicam.
- A errata não fica no repositório nem vai nos apps, e nenhum usuário lê `book_patches`. O banco só
  a aplica em livros prontos, sobre entradas que já existem com o valor esperado.
- O banco recusa texto corrido na errata: aceita números, listas pequenas e textos de até 40
  caracteres e 6 palavras, fora dos campos de texto e das seções. É uma barreira, não uma garantia:
  revise cada errata antes de publicar.
- Limite da prova de posse: ela é a importação do arquivo, sem conferência com o livro físico.
- Testes: `packages/database/test/rls/book-updates.test.ts`.

## Storage

| Bucket                               | Acesso                                                                                                                                     | Caminhos                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `avatars` (público, desativado)      | Leitura pública e remoção na própria pasta. **Envio e troca bloqueados** desde a migração de 2026-10-16 (o produto não tem foto de perfil) | `{user_id}/{arquivo}`                                                                                             |
| `campaign-media` (privado, até 2 MB) | URLs assinadas de curta duração                                                                                                            | `campaigns/{id}/cover/…`, `campaigns/{id}/creatures/…`, `campaigns/{id}/sessions/{sessão}/…`, `characters/{id}/…` |

- `campaign-files` (privado, só PDF, até 20 MB), em `campaigns/{id}/files/{uuid}.pdf`: só o mestre envia e apaga. O
  jogador lê apenas enquanto a revelação do PDF estiver liberada para ele, por URL assinada de curta duração. O nome
  do arquivo, o quadro e a existência do PDF não chegam ao jogador antes disso. Testes em
  `group-items-board-pdf.test.ts`.
- `book-sources` (privado, só JSON, até 30 MB): arquivo original dos livros, lido só pelo dono por
  URL assinada de 1 minuto.
- Nos buckets de imagem, só PNG, JPEG e WebP são aceitos, verificando o MIME no bucket e a extensão do nome. SVG é
  recusado porque pode conter scripts. Os nomes de arquivo seguem um padrão restrito.
- **Tamanho:** o site reduz as imagens no navegador antes do envio (lado maior de 768 px para
  retratos, 1024 px para NPCs e monstros e 1600 px para roteiros, regravadas em WebP;
  `IMAGE_PRESETS` em `@codexveil/validation`). O limite de 2 MB do bucket vale no servidor
  mesmo para quem chamar a API diretamente.
- **Leitura da mídia privada:** mestres leem toda a mídia da campanha. Os demais participantes
  leem a capa, imagens de NPCs revelados e imagens de blocos públicos de sessões publicadas.
  Retratos seguem `can_view_character`.
- **Capa na criação da campanha (site):** a imagem vai junto com o formulário (Server Action,
  limite de 3 MB em `next.config.ts`), é conferida (tipo e 2 MB) e enviada com a sessão do
  próprio usuário, então as policies do Storage valem igual ao envio pelo navegador.
- **Escrita:** quem pode editar o registro de destino. As colunas `cover_path`, `image_path` e
  `portrait_path` têm `CHECK` exigindo que o caminho esteja na pasta do próprio registro.

**Imagens de livros (2026-11-12):** bucket privado `book-assets`, caminho
`{sistema}/{livro}/{hash}-{ext}` validado por expressão regular. Só envia quem tem um exemplar do
livro; leem o dono e os mestres das campanhas dele que liberaram o livro. Jogadores não leem o
bucket: o mestre copia as imagens para `campaign-media` ao usar uma missão, e lá valem as regras
de sempre. Sem UPDATE nem DELETE: o nome é o hash SHA-256 do conteúdo, conferido no navegador antes
do envio, então uma imagem não troca de lugar com outra. O caso de alguém enviar primeiro um
conteúdo falso com o nome do hash exigiria conhecer o hash, ou seja, ter o livro.

## Autenticação

- Supabase Auth com confirmação de e-mail obrigatória (`enable_confirmations = true`), senha
  mínima de 8 caracteres e `secure_password_change`.
- Web: sessão em cookies via `@supabase/ssr`, renovada pelo `proxy.ts` a cada requisição. As
  rotas privadas redirecionam para `/entrar` com o motivo (sessão expirada ou não autenticado),
  e esses redirecionamentos são enviados com `Cache-Control: private, no-store`.
- Mobile: sessão no SQLite privado do app, com renovação pausada em segundo plano.

## Assistente de IA

- A chave `GEMINI_API_KEY` fica só no servidor (Vercel). A rota `/api/assistente` exige sessão.
- Provedor: Google Gemini no plano gratuito, em que o Google pode usar as perguntas para melhorar
  os modelos. O contexto não leva e-mails nem dados de outras pessoas; só campanha, papel e ficha.
- O contexto (campanha, papel, ficha aberta) é lido com o cliente do Supabase da própria pessoa:
  o RLS garante que segredos do mestre não chegam a jogadores.
- Sem cota por pessoa desde 2026-10-23 (uso só do responsável e amigos; o limite é o do plano gratuito do
  Gemini). A função `consume_assistant_question` continua no banco, sem uso. Pergunta de
  até 2.000 caracteres e contexto de até 12.000. Conversas não são gravadas.

## Cabeçalhos HTTP (web)

`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva (microfone só para o próprio site, desde 2026-10-26, para o ditado por voz no chat do Tomo) e
`Cross-Origin-Opener-Policy: same-origin` (`apps/web/next.config.ts`).

## Testes de segurança

Além dos testes abaixo, `packages/database/test/live/supabase.live.test.ts` repete os cenários
principais (anônimo, estranho com UUID, segredos de NPCs, blocos `gm`, cena, anotações e
Storage) contra o Supabase real, pelas mesmas consultas dos apps (veja
[`PROGRESS.md`](PROGRESS.md#teste-ao-vivo-contra-o-supabase-real)).

Os testes ficam em `packages/database/test/rls/` e rodam com PGlite, com o papel e o JWT
reais de cada usuário:

- `campaigns.test.ts`: perfis, acesso anônimo (nenhum dado privado nem RPC), campanha alheia
  por troca de UUID, edição sem ser mestre, arquivamento, gestão de participantes e papéis,
  transferência, limites de plano e isolamento entre campanhas do mesmo mestre.
- `characters.test.ts`: ficha de outro jogador (mesmo com o UUID correto), visibilidade do
  grupo, fichas travadas, versão e dono imutáveis, controle otimista, alterações simultâneas
  de mestre e jogador, histórico imutável, isolamento, mestre e co-mestre impedidos de criar ou
  vincular personagens na própria campanha, criação completa (inventário e habilidades) mesmo
  com a ficha travada, listas grandes demais recusadas e a duração das condições (quem pode
  passar rodadas e valores fora do intervalo).
- `invites.test.ts`: código gerado no servidor, validade máxima, uso único dos convites
  pessoais, limite de usos, convites expirados e revogados, prévia que não revela a campanha,
  campanha arquivada e e-mail não confirmado ou diferente.
- `sessions.test.ts`: blocos `gm`, sessões não publicadas, blocos malformados ou com HTML,
  bloco apontando para outra campanha, `creature_gm_data`, cena e combate exclusivos do mestre,
  anotações por visibilidade, referências de blocos públicos que não vazam segredos e o mapa
  de rodadas das condições da cena (formato inválido recusado; só o mestre passa rodadas).
- `storage.test.ts`: tipo e tamanho por bucket, envio de avatar recusado (inclusive na
  própria pasta e pelo perfil), capas, imagem de NPC oculto, imagem de roteiro, caminhos fora do
  padrão e retratos.

## Limitações conhecidas

- **Regras de jogo não são segurança.** O banco garante quem cria e edita cada personagem,
  mas não confere se a ficha segue o SRD ou as regras do mestre (nível inicial, método de
  atributos). O site valida no servidor; o app valida no aparelho. Quem chamar a API
  diretamente pode gravar uma ficha fora das regras, e o mestre continua vendo e podendo
  travar a edição das fichas da campanha.

- **Não há Content-Security-Policy.** Ela deve ser adicionada depois da validação ao vivo, para
  não bloquear as conexões com o Supabase e o Realtime.
- **Limite de tentativas em RPCs:** o Supabase limita as tentativas de Auth, mas não as chamadas
  a `get_invite_preview` e `accept_campaign_invite`. Com 60 bits de entropia, adivinhar um
  código por força bruta não é viável, mas um limite por IP (WAF ou Edge Function) é
  recomendado em produção.
- O que falta validar contra o Supabase real está em
  [`PENDENCIAS.md`](PENDENCIAS.md#16-testes).

## Como reportar uma vulnerabilidade

Não abra uma issue pública. Entre em contato com o mantenedor do repositório por um canal
privado (por exemplo, GitHub Security Advisories).

## Terceira rodada (2026-10-17)

- **Dados:** os clientes não gravam resultados. `roll_dice` (SECURITY DEFINER) confere a
  participação, o personagem (dono ou mestre) e os limites da expressão, sorteia e grava; não há
  policy de insert/update. Rolagens secretas só para quem rolou e mestres (RLS e Realtime).
- **Turnos:** os encontros seguem exclusivos do mestre; os jogadores leem `campaign_turns`, sem
  participantes ocultos e, se o mestre quiser, sem a ordem completa.
- **Itens da campanha:** mesmo modelo das criaturas (mestre vê tudo; jogadores, os revelados).
- **Notificações:** tokens de aparelho só são lidos pelo dono e pela Edge Function (chave
  secreta). A função confere o JWT, exige o papel de mestre e não repete a mesma data. O
  `google-services.json` fica no EAS (variável de ambiente), nunca no repositório público.

## Níveis liberados pelo mestre (2026-10-20)

Em campanha, só o mestre libera níveis (`grant_character_level`; a coluna `granted_level` não tem
permissão de escrita direta). O banco recusa (`CVLVL`) a ficha de um jogador cujo nível total passe
do liberado. Enquanto há nível liberado pendente, o dono pode salvar a ficha e criar habilidades
mesmo com a edição de fichas bloqueada pela campanha.

## Login com Google (2026-10-21)

- OAuth pelo Supabase; o retorno só segue para caminhos internos (`safeRedirectPath`). O segredo
  do cliente Google nunca vai para arquivos: o `config.toml` usa `env(...)`.
- App em PKCE: o código que volta por `codexveil://google` só vale com o verificador guardado no
  próprio aparelho.

## Grade da sessão (2026-10-21)

- **Anotações secretas do mestre** ficam em `session_map_secrets`, tabela separada sem nenhuma
  policy para jogadores (não vão junto com o mapa, que todos os membros leem).

- **Mapas:** o mestre vê e edita todos; jogadores recebem do banco só o mapa ativo da campanha
  (RLS), e a imagem em `campaigns/{id}/maps/` só é liberada para o mapa ativo.
- **Tokens ocultos** (`is_hidden`) nunca chegam aos jogadores (RLS, inclusive no Realtime).
- **Movimento:** jogadores não têm `update` em `map_tokens`; movem só o token do próprio
  personagem pela função `move_my_token` (SECURITY DEFINER), que confere o dono, o mapa ativo,
  a campanha ativa e os limites da grade.
- **Névoa e linha de visão são recursos visuais:** a imagem inteira do mapa ativo chega ao
  jogador; o que é realmente secreto deve ficar em tokens ocultos.

## Perguntas do mestre (2026-10-26)

As respostas às perguntas de criação (`character_answers`) só são lidas pelo dono do personagem e
pelos mestres da campanha (RLS). Só o dono grava, e só para a campanha em que o personagem está. A
obrigatoriedade fica no banco (verificação adiada no fim da transação), valendo para o site e o app.

## Quadros livres (2026-10-27)

`campaign_boards` é só do mestre: só quem é mestre da campanha lê, e só quem a gerencia cria,
altera e apaga (RLS, com teste). Jogadores e quem é de fora não leem nada. As imagens ficam em
`campaigns/<id>/boards/`, com envio permitido só a quem gerencia a campanha; o editor só aceita
caminhos dessa pasta. As colunas que o cliente grava são limitadas por `grant`.

## Ações do Tomo (2026-10-27)

O modelo só **propõe** ações (texto); quem grava é a Server Action `runTomoAction`, chamada quando a
pessoa confirma no cartão. Ela valida o conteúdo com zod, confere o papel (ações de mestre exigem ser
mestre de uma campanha ativa; inventário exige poder editar o personagem) e grava com o cliente da
própria pessoa, então o RLS decide no fim. O modelo só recebe as instruções das ações que a pessoa
pode usar na página aberta.

## Amigos e fichas compartilhadas (2026-10-27)

- O código de amigo só revela que a conta existe para quem o tem; pedir pelo id só funciona para
  quem já divide uma campanha. Perfis ficam visíveis só entre quem tem pedido ou amizade.
- Convite direto para amigo usa `invited_user_id`: o mestre não vê o e-mail do amigo, e só o amigo
  convidado consegue aceitar (os outros recebem a mesma recusa de convite pessoal).
- Ficha compartilhada é só leitura: as regras de edição não mudaram. O compartilhamento só pode ser
  criado pelo dono, só para amigos, e para de valer quando a amizade é desfeita.

## Anotações individuais (2026-10-30)

`campaign_notes` só é lida, editada e apagada pelo autor (nem o mestre lê as dos jogadores). Desde
2026-12-21, o mestre também pode criar as de `visibility = 'gm'`, que todos os mestres da campanha leem e só o
autor edita. A restrição `campaign_notes_private` impede criar anotação visível a jogadores.

`body_transfers` guarda a ficha de antes, com a Humanidade: só o mestre lê e ninguém escreve direto. A foto de
veículo (`characters/<ficha>/veiculo-…`) é lida por quem vê uma ficha que tenha o veículo.

## Taverna (2026-10-30)

`tavern_messages`: mensagens de campanha só para os participantes; diretas só entre amigos
(`are_friends`) e lidas só pelas duas pessoas. O autor pode apagar a própria. Nada com mais de 24
horas é lido, e as vencidas são apagadas a cada mensagem nova. O Realtime aplica o mesmo RLS.

## Foto da conta Google no retrato

`preferences.avatar` aceita, além dos retratos desenhados, só endereços
`https://lhN.googleusercontent.com/...` (validação em `@codexveil/validation`). O site recusa salvar
uma foto diferente da que está nos metadados da conta. As imagens carregam com
`referrerPolicy="no-referrer"`.

## Baralhos do Assimilação

O monte (`card_decks.pile`) revela as próximas cartas, então só o mestre o lê. Os jogadores recebem
apenas a carta mostrada, por uma função `security definer` que confere a participação na campanha.

Em 2026-11-02, a auditoria de grants de coluna encontrou que o cliente usava `upsert` em
`card_decks`: o PostgREST incluía `campaign_id` e `deck` no `DO UPDATE`, embora `authenticated`
só possa atualizar `pile`, `drawn` e `shown`. O cliente agora atualiza apenas essas três colunas e
insere as chaves somente na criação. O teste PGlite reproduz o 42501 e protege o caminho corrigido.
O inventário completo está em [`AUDITORIA_GRAVACOES_2026-11-02.md`](AUDITORIA_GRAVACOES_2026-11-02.md).

## Mapa e call (2026-11-02)

- Condições, iluminação, luzes e visão no escuro só são alteradas pelo mestre (política de update
  existente de `map_tokens`/`session_maps` + GRANT por coluna); jogadores recebem os valores
  apenas dos mapas e tokens que já podem ver.
- `close_idle_call_rooms()` é `security definer` e só muda o status de salas paradas há 6 h; não
  devolve dados.

## Agenda da campanha (2026-11-02)

- Leitura das votações, datas e respostas só para membros da campanha (RLS). Sem INSERT/UPDATE
  direto: propor e confirmar exigem `can_manage_campaign`; votar exige ser membro e a votação
  estar aberta. Teste em `packages/database/test/rls/schedule-polls.test.ts`.

## Imagens de personagem (2026-11-11)

Participantes da campanha leem o token de cada personagem do grupo e o retrato quando o dono
compartilha (`share_portrait`); imagens de NPC só enquanto o NPC está visível num mapa ativo.
A checagem é feita por `private.can_read_character_image` (security definer), que não expõe a
ficha: as fichas ocultas continuam inacessíveis.

## Recursos de criador (2026-11-15)

`profiles.creator_features` libera as auras dos dados. A coluna não está entre as que o usuário pode alterar no próprio perfil; só a administração do banco a liga, por comando avulso (sem e-mail em arquivo). Gatilhos recusam a aura em dados salvos e a removem das preferências de quem não é criador.

`dice_aura_grants`: só uma conta de criador libera auras, só para amigos aceitos (`private.are_friends`), e só quem liberou retira. O amigo lê apenas as próprias liberações. Os gatilhos de aura passam a aceitar a aura liberada (`private.can_use_aura`); ao retirar a liberação, a aura sai dos dados salvos e do dado padrão do amigo.

**Correção (2026-11-22):** `move_my_token` deixava qualquer jogador mover o token de personagem de outro: `owner_id = auth.uid()` vira nulo em tokens sem dono e `not (nulo or falso)` não dispara a recusa. Agora a comparação nula conta como falsa (`20261122150000_move_my_token_null_fix.sql`). **Sons do crítico:** a pasta `users/{conta}/sounds/` aceita só áudio pelo nome do arquivo; o dono envia e apaga, quem divide campanha lê.

- Imagens do crítico em `users/<conta>/auras/` (PNG/JPG/WebP/GIF): só o dono envia e apaga; quem divide campanha lê (2026-11-22).

## Auditoria de 2026-12-26

- **Humanidade:** o jogador vê a dezena e a frase. Salvar valores por tentativa não revela nem aumenta o número guardado. Ainda dá para
  estimar editando EMP e implantes, e o custo por implante continua nos dados da loja que chegam ao navegador.
- **Mapa:** token coberto pela névoa não sai do banco para outro jogador. Mostrar um mapa revela só os personagens do grupo.
- **Livros:** a contagem de ameaças, missões e páginas do mestre só chega a quem pode abrir aquele tipo.
- **Call:** a transcrição não escuta com o microfone desligado, e a reconexão mantém o microfone como estava.
- **Tomo:** trechos de livro com o custo de Humanidade não vão para a conversa do jogador.
- **Custo de cada cromo (2026-12-29):** o jogador recebe só "custa Humanidade: sim ou não" (`cp_book_rows` e `cp_public_sheet`). O número, o
  dado e a perda por papel ficam no banco. Quem importou o próprio livro continua podendo ler o arquivo que enviou.
- **Corpo trocado e versões da ficha:** ficam em `character_secrets` e `character_snapshot_secrets`, que só o mestre lê.
- **Contatos e PM:** as tabelas ficam no esquema `private`, sem leitura direta. `cp_contacts` devolve só o que foi liberado ou repassado;
  `cp_award_ip` só aceita o mestre, e um gatilho recusa qualquer aumento de PM feito por outro caminho. O saldo fica em `character_ip`, que só o dono e o mestre leem.
- **Acampamento:** `sds_camps` é lida pelos membros e alterada só por `sds_change_camp`.
