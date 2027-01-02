# Modelo de dados e migrações

**2026-12-27:** `20261230100000_api_scope_livros.sql` cria a permissão `livros` das chaves do Muse. Ela entra na lista aceita por `api_keys` e por `add_api_key_scopes`, e a chave ativa que já tinha as sete permissões ganha a nova. Cria `search_book_entries_page` (a busca do Tomo com posição e total, sujeita à RLS) e libera as duas buscas em `api_scope_for` com `ler`. Aplicada em produção depois do dry-run.

**2026-12-10:** `20261210120000_encounter_phase.sql` adiciona `encounters.phase` e `campaign_turns.phase` (`smallint` 0–2: geral, ataques à distância, corpo a corpo; padrão 0), com UPDATE de coluna liberado em `encounters` (o RLS limita ao mestre) e o gatilho `encounters_sync_phase`, que copia a fase para o resumo que os jogadores leem (roda depois de `encounters_refresh_turn`). Usada só no Ordem Paranormal 2. Aplicada em produção depois do dry-run.

**2026-12-09:** `20261209100000_map_weather.sql` adiciona `session_maps.weather` (`none`, `rain`, `storm`, `snow`, `fog`, `ash`; padrão `none`), com UPDATE de coluna liberado (o RLS de mapas limita ao mestre); aplicada em produção.

## Rodada de 2026-12-21 (tarde)

- `20261222100000_character_secrets.sql`: a Humanidade do Cyberpunk RED (atual, histórico, perda permanente
  e perda de cada peça) sai de `characters.sheet` para `character_secrets`. O RLS entrega a linha só ao
  mestre da campanha ou ao mestre dono do NPC; o jogador dono da ficha não lê nada. O gatilho `characters_split_humanity`
  separa os números ao salvar: o mestre manda os novos com `humanity.full: true`; de qualquer outra pessoa,
  valem os guardados. A ficha do jogador fica com `masked`, a faixa (`band`) e a Humanidade arredondada para
  a Empatia que ele já vê. As cópias de segurança passam pelo mesmo corte, e a cópia de antes da migração
  está em `private.humanity_backup`.
- `20261222110000_library_folders_videos.sql`:
  - bloco `speech` (balão) em `session_block_type` e `session_block_branches` (botões de ramificação, só
    do mestre);
  - `characters.npc_kind` e `npc_archived_at`, `creatures.archived_at` e `set_character_npc_state`;
  - `library_folders` (`grupo` ou `pasta`) e `library_entries`, só do mestre, com limite por campanha;
  - `campaign_videos` (registro; o arquivo mora no R2), `campaign_cutscenes` (uma linha por campanha, no
    tempo real) e as funções `play_cutscene`, `control_cutscene`, `current_cutscene`,
    `video_storage_usage`, `list_video_trash` e `clear_video_trash`;
  - `search_book_entries`: busca do Tomo nos livros que a pessoa pode ler.

Aplicadas em produção depois do dry-run. As 16 fichas de Cyberpunk foram comparadas antes e depois: mesma
Humanidade em todas.

## Rodada de 2026-12-21

- `20261221100000_session_block_reveal_order.sql`: `session_blocks.revealed_at`, preenchida pelo banco
  quando o bloco vai para os jogadores e limpa quando volta. A lista do jogador segue essa ordem.
- `20261221110000_muse_api_link_character.sql`: a chave com `personagens` pode chamar as funções de
  vincular e desvincular (`set_character_campaign` e a versão com respostas).
- `20261221120000_muse_api_images_combat.sql`: licenças por arquivo para a API ler e gravar imagens, e
  as tabelas e funções do combate na permissão `sessoes`.
- `20261221130000_campaign_aura.sql`: `campaigns.aura`, que só o mestre troca.

Aplicadas em produção depois do dry-run.

## API do Muse (`20261220120000_muse_api.sql`, 2026-12-20)

- `public.api_keys`: chaves do Muse por pessoa (`user_id` padrão `auth.uid()`), com nome, prefixo
  visível (`cvk_` + 6), `key_hash` (SHA-256 em hexadecimal, único; a chave nunca é guardada),
  permissões (`ler`, `campanhas`, `sessoes`, `biblioteca`, `mapas`, `personagens`, `imagens`),
  validade, revogação, primeiro e último uso, IP do último uso e contagem de chamadas do dia. RLS:
  o dono lê, cria e revoga **só com sessão normal** (sem `api_key_id` no token). Grants por coluna:
  `key_hash` não é legível; UPDATE só em `revoked_at`. Gatilho `private.check_api_key_change`: até
  20 ativas, validade no futuro, revogação sem volta.
- `public.api_audit`: o que cada chave criou, editou, apagou, liberou ou ocultou (ação, tipo e id do
  alvo, nome da chave, hora). O dono lê com sessão normal; só `api_audit_log` grava.
- `private.api_key_usage` (chamadas por minuto, guardadas 2 h), `private.api_tickets` (bilhetes de
  2 min, só o hash) e `private.api_idempotency` (respostas de criação por `Idempotency-Key`, 24 h).
- Funções: `api_key_begin(chave, ip)` (confere o hash, limite de 300/min e 20.000/dia, último uso,
  limpeza e bilhete), `api_ticket_owner`, `api_scope_for(método, caminho)` (permissão por tabela,
  função e método; `null` = proibido), `api_pre_request` (gancho do PostgREST, ver
  [`SECURITY.md`](SECURITY.md)), `api_audit_log`, `api_idem_get`, `api_idem_put`.
- O papel `authenticator` ganhou `pgrst.db_pre_request = public.api_pre_request`. Para desligar o
  gancho numa emergência: `alter role authenticator reset pgrst.db_pre_request; notify pgrst,
'reload config';` (a API do Muse para; o resto do Codexveil segue igual).
- Validada antes numa transação desfeita (`begin … rollback`) com asserções; aplicada em produção
  depois do dry-run, seguida do teste ao vivo completo.

## NPC de ficha completa na Biblioteca (`20261220100000_npc_sheet_release.sql`, 2026-12-20)

`creatures.npc_character_id` liga o cartão público da Biblioteca à ficha completa de NPC do mestre
(um cartão por ficha em cada campanha; `on delete set null`). O gatilho
`private.check_creature_npc_character` só aceita ficha do próprio mestre guardada como NPC naquela
campanha. Os jogadores veem o cartão (nome, descrição, imagem), nunca a ficha. Aplicada em produção
depois do dry-run.

## Inativação das auras recentes (2026-11-19)

A migração `20261119100000_inactivate_recent_dice_auras.sql` inativa `sungod`, `tarrasque`,
`sans`, `hollow`, `doom`, `zoro`, `blackhole`, `fullmetal`, `sahur`, `spider`, `akatsuki`,
`hisoka`, `valorant`, `league` e `mario`. Ela limpa essas chaves de `user_dice.aura`,
`profiles.preferences.dice.aura` e `dice_aura_grants`, retira-as das duas constraints e faz
`private.can_use_aura` recusá-las inclusive para contas de criador. Os identificadores continuam
no catálogo da aplicação exclusivamente para exibição como “Em breve”. O dry-run listou somente
essa migração, aplicada no projeto CODEXVEIL em 2026-11-19.

## Seis novas auras (2026-11-17)

A migração `20261117110000_dice_auras_six_more.sql` recria as constraints de
`user_dice.aura` e `dice_aura_grants.aura` incluindo `spider`, `akatsuki`, `hisoka`, `valorant`,
`league` e `mario`. Ela não altera dados, políticas RLS ou concessões existentes; contas comuns
continuam impedidas de salvar uma aura e amigos dependem da concessão do criador. O dry-run listou
somente essa migração, aplicada em produção no projeto CODEXVEIL em 2026-11-17.

## Aura Sans (2026-11-17)

A migração `20261117100000_dice_aura_sans.sql` recria as constraints de `user_dice.aura` e
`dice_aura_grants.aura` incluindo as chaves `sans`, `hollow`, `doom`, `zoro`, `blackhole` e
`fullmetal` e `sahur`. Ela não altera dados existentes nem concede a
aura automaticamente: segue as mesmas regras de conta de criador e liberação para amigos.

**2026-11-16:** `20261116130000_dice_auras_six.sql` amplia `user_dice_aura_check` e `dice_aura_grants_aura_check` com `sakura`, `phoenix`, `kitsune`, `mirror`, `aurora` e `zombie` (aplicada em produção).

## Ordem Paranormal RPG 2 (2026-11-12)

A migração `20261112120000_ordem2.sql` adiciona o sistema `ordem2`, amplia
`book_entries_kind_check` com `tool`, `mission`, `scene`, `point_of_interest`, `creature`, `map` e
`handout` e atualiza `private.can_read_book_entry`: jogadores leem `tool`; as missões e o resto
ficam com o dono e os mestres. Cria o bucket privado `book-assets` (10 MB, PNG/JPEG/WebP) com
`private.book_asset_parts`, `private.can_write_book_asset` e `private.can_read_book_asset`. O
caminho é `{sistema}/{livro}/{hash}-{ext}`. Envia quem tem um exemplar do livro (dono de um
`book_packs` com o mesmo sistema e livro); leem o dono e os mestres das campanhas desse dono que
liberaram o livro. Não há política de UPDATE nem DELETE: a imagem não é sobrescrita. Testes em
`packages/database/test/rls/ordem2.test.ts`. Aplicada em produção em 2026-11-12, depois do dry-run.

## Modo Festa (2026-12-18)

A migração `20261218100000_party_mode.sql` cria `party_rooms`, `party_players`, `party_rounds`,
`party_submissions` e `party_votes`. A RLS só permite leitura a quem está na sala; a ação e o voto de
outra pessoa só aparecem depois da revelação, e ação ocultada só para o mestre. Toda escrita passa por
funções `party_*` (`security definer`, só `authenticated`) que travam a sala, conferem papel, fase e
prazo (2 s de tolerância) e aumentam `party_rooms.version`, que está na publicação do Realtime. Não toca
em tabela existente. Testes em `packages/database/test/rls/party.test.ts` e
`packages/database/test/live/party.live.test.ts`. Detalhes em [`MODO_FESTA.md`](MODO_FESTA.md). Aplicada em produção
em 2026-12-18, depois de um dry-run que listou só ela.

`20261219100000_party_delete_room.sql` acrescenta `party_delete_room(p_room_id)`: só o mestre, só com a
sala em `fim`; apaga a linha e o resto vai em cascata. Aplicada em produção em 2026-12-19, depois de um
dry-run que listou só ela.

## Cyberpunk RED (2026-12-17)

A migração `20261217100000_cyberpunk_red.sql` adiciona `rpg_systems.id = 'cyberpunk-red'`, amplia
`book_entries_kind_check` com `cp_role`, `cp_gear`, `cp_cyberware`, `cp_program`, `cp_injury`,
`cp_lifepath`, `cp_table` e `cp_gm`, e atualiza `private.can_read_book_entry`: jogadores da campanha com
o livro liberado leem todos, menos `cp_gm` (capítulo do mestre). Só acrescenta; não altera dados. Teste em
`packages/database/test/rls/cyberpunk-red.test.ts`. O dry-run listou só ela.

## O Som das Seis (2026-12-10)

A migração `20261210130000_som_das_seis.sql` adiciona só a referência
`rpg_systems.id = 'som-das-seis'` (`on conflict do nothing`). Ficha em `characters.sheet`, regras da
campanha em `campaigns.character_rules` e PDJs em `creatures`, todos JSON validados pelo módulo; não
há tabela, política RLS nem segredo novos. O teste RLS de campanhas inclui o novo sistema.
Aplicada em produção em 2026-12-11, depois de um dry-run que listou só ela.

## Triangle Agency (2026-11-03)

A migração `20261103150000_triangle_agency.sql` adiciona somente a referência
`rpg_systems.id = 'triangle-agency'`. Fichas continuam em `characters.sheet` (JSON validado pelo
módulo) e livros usam `book_packs`/`book_entries`; não há nova tabela, política RLS ou segredo.
A mesma migração amplia `book_entries_kind_check` com os seis tipos próprios do livro e atualiza a
regra de leitura: ARC, habilidades e requisições podem ser lidos pelos jogadores da campanha;
`locked_document` continua restrito ao dono e aos mestres. O dry-run de 2026-11-03 listou somente
essa migração; ela não foi aplicada em produção.

O esquema fica em `supabase/migrations/` (Postgres 17 no Supabase). As regras de acesso estão
em [`SECURITY.md`](SECURITY.md).

Em 2026-11-02, `20261102110000_call_security_hardening.sql` passou a derivar
`highlight_runs.campaign_id` da sessão por gatilho e ampliou o retorno de `find_call_room` com o
`owner_id`. `20261102120000_highlight_generation_lock.sql` acrescentou o estado `running`, um índice
parcial único por sessão e as RPCs `start_highlight_run` / `finish_highlight_run`; locks abandonados
expiram em três minutos. As duas migrações estão aplicadas no Supabase de produção.

## Convenções

- Todas as tabelas de `public` têm RLS habilitado e **GRANTs explícitos por coluna**. Colunas
  controladas pelo servidor (`id`, `version`, `created_at`, `owner_id`, `code`, `uses_count`
  etc.) não podem ser escritas pelos clientes.
- Funções auxiliares de autorização ficam no esquema `private`, que não é exposto pela API.
- Funções `SECURITY DEFINER` usam `set search_path = ''` e nomes qualificados.
- Textos têm limites de tamanho e rejeitam caracteres de controle (`private.is_clean_text`,
  `private.is_single_line`). JSONs têm tipo e tamanho máximo verificados.
- Timestamps em `timestamptz`. `updated_at` e `version` são mantidos por gatilhos.
- Erros de regra de negócio usam SQLSTATEs próprios: `CVLIM` (limite do plano) e `CVARC`
  (campanha arquivada).

## Migrações

| `20261019120000_tormenta20.sql` | Sistema `tormenta20` em `rpg_systems`; `book_entries.kind` aceita `deity` e `equipment`; edição livre em `book_packs` (ex.: "Jogo do Ano"); jogadores leem divindades e equipamento dos livros liberados |
| `20261024100000_dice_color_session_only.sql` | Cor dos dados só com sessão em andamento; rolagens fora da sessão não exigem cor |
| `20261024110000_set_my_attendance.sql` | `set_my_attendance`: resposta de presença validada no banco |
| `20261024120000_book_content_dedupe.sql` | Livros com conteúdo idêntico guardam as entradas uma vez só (`content_hash`, `content_pack_id`, `finish_book_import`) |
| `20261025100000_character_drafts.sql` | `character_drafts`: criação de personagem salva incompleta (só o dono; até 20) |
| `20261025110000_book_tables_class_options.sql` | Tipos de entrada `class_option` (Tasha; jogadores leem) e `table` (tabelas de tesouro do T20; só o mestre) |
| `20261025120000_note_images.sql` | `campaign_notes.image_path` e imagens das anotações no `campaign-media` (só o autor envia; leitura pela visibilidade) |
| `20261025130000_session_covers.sql` | `sessions.cover_path`: capa da sessão (jogadores veem nas publicadas) |
| `20261026100000_player_map_areas.sql` | `add_my_map_area` / `clear_my_map_areas`: o jogador põe e tira as próprias áreas de magia no mapa ativo (marcadas com `by`; até 10 por mapa) |
| `20261230110000_book_editions.sql` | Edição mais nova de cada livro para quem já importou: `private.book_editions`, `private.book_edition_entries`, versões em `book_packs` e `book_revisions`, `publish_book_edition` e `apply_book_edition_to` |
| `20261230120000_campaign_aura_none.sql` | `campaigns.aura` aceita `nenhuma`; vazio passa a valer o efeito do sistema |
| `20261230130000_book_edition_proof.sql` | a prova de posse do livro passa a exigir a parte do mestre; um livro com erro não trava os outros |
| `20261231100000_cp_net_systems_money.sql` | `cp_net_systems` (só o mestre), Humanidade máxima manual em `character_secrets` e histórico de edinhos em toda mudança de saldo |
| `20261231200000_som_das_seis_camp.sql` | `sds_camps`: uma linha por campanha, lida pelos membros e alterada só por `sds_change_camp`, com versão e histórico |
| `20261231300000_book_reimport.sql` | importação em lotes trocada numa transação só (`begin/stage/commit/cancel_book_import`); a cópia antiga só sai no fim |
| `20261231400000_cp_contacts_ip.sql` | contatos liberados e repassados, PM concedidos só pelo mestre, custo do cromo e corpo fora da ficha pública, segredos por versão da ficha e correção da perda de Humanidade |
| `20270101100000_cp_skill_guard.sql` | subir perícia ou papel exige o gasto exato de PM; `cp_unpaid_progress` marca aumentos grátis de ficha fora de campanha |
| `20270102100000_cp_unpaid_progress.sql` | `cp_ip_state` e `cp_undo_ip` (ver e desfazer aumento sem PM), gastos negativos em `cp_ip_history` e `kept_zero` para não apagar perícia que já existia em zero |
| `20270103100000_cp_ip_private.sql` | saldo de PM em `character_ip`, lido só pelo dono e pelo mestre; a ficha recusa guardar o campo; valores antigos das versões arquivados em `private.cp_ip_legacy` |
| `20261216100000_book_updates.sql` | Atualização automática de livros: `book_sources` (bucket `book-sources`), `book_patches`, `book_revisions`, versões em `book_packs` e as RPCs de atualizar, voltar e publicar errata |
| `20261026110000_orphan_media.sql` | `list_orphan_media`: arquivos do `campaign-media` que nenhuma linha usa (só `service_role`; usada pela Edge Function `cleanup-orphans`) |

| Arquivo                                       | Conteúdo                                                                                                                                                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261016120000_foundation.sql`               | Esquema `private`, enums, utilitários, `rpg_systems`, `plans`, `user_plans`, `profiles` e criação do perfil no cadastro                                                                                                     |
| `20261016120100_campaigns.sql`                | `campaigns`, `campaign_members`, `campaign_invites`, funções de autorização e RPCs de convite, participantes, transferência e arquivamento                                                                                  |
| `20261016120200_characters.sql`               | `characters` e tabelas filhas, regras de visualização e edição, histórico, cópias de segurança e operações atômicas                                                                                                         |
| `20261016120300_sessions_library.sql`         | `creatures`, `creature_gm_data`, `sessions`, `session_blocks`, `session_entities`, `encounters`, `encounter_combatants`, `campaign_notes` e operações de roteiro                                                            |
| `20261016120400_storage.sql`                  | Buckets `avatars` e `campaign-media` e as policies de `storage.objects`                                                                                                                                                     |
| `20261016120500_realtime.sql`                 | Tabelas publicadas em `supabase_realtime`                                                                                                                                                                                   |
| `20261016130000_character_creation_rules.sql` | `campaigns.character_rules`; mestres não são donos de personagens das próprias campanhas (`CVGMC`); `create_character` com inventário e habilidades iniciais; envio de avatares bloqueado; mídia de até 2 MB                |
| `20261017120000_condition_durations.sql`      | Duração das condições em rodadas: `character_conditions.rounds_remaining`, `session_entities.condition_rounds` (podado pela lista `conditions`) e as funções `tick_character_conditions` e `tick_session_entity_conditions` |

## Entidades

### Contas e referência

| Tabela                 | Descrição                                                                                                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`             | Um por conta (`auth.users`), criado por gatilho. Guarda nome de exibição, bio e `preferences` (JSON). **Não tem papel global.** A coluna `avatar_path` ficou sem uso: o produto não tem foto de perfil e o cliente não pode mais alterá-la. |
| `rpg_systems`          | Sistemas suportados (hoje `dnd5e`). Cada id precisa existir em `@codexveil/rpg-systems`.                                                                                                                                                    |
| `plans` / `user_plans` | Limites configuráveis por plano (`null` = ilimitado). Sem linha em `user_plans`, vale o plano `free`.                                                                                                                                       |

### Campanhas

| Tabela             | Descrição                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `campaigns`        | Nome, descrição, capa, sistema, dono, `status` (`active`/`archived`), `archived_at`, as configurações `party_sheets_visible` e `players_can_edit_sheets` e `character_rules` (JSON de até 4 KB com as regras de criação do mestre, validado pelo módulo do sistema; em D&D: nível inicial, métodos de atributo, alinhamentos malignos e os livros oficiais liberados, `sourcebooks`). A capa (`cover_path`) é enviada pelo mestre no site e no app. |
| `campaign_members` | PK `(campaign_id, user_id)` e `role` (`gm`/`player`). Só é escrita por gatilho (o dono vira mestre) e por RPCs.                                                                                                                                                                                                                                                                                                                                     |
| `campaign_invites` | Código de 12 caracteres gerado no banco, `invited_email` opcional (convite pessoal de uso único), `max_uses` (1 a 50), `uses_count`, `expires_at` (até 30 dias), `revoked_at` e `declined_at`.                                                                                                                                                                                                                                                      |
| `campaign_notes`   | Anotações com `visibility`: `gm` (só os mestres) ou `author` (só o autor). Têm `is_pinned` e `version`.                                                                                                                                                                                                                                                                                                                                             |

### Personagens

| Tabela                 | Descrição                                                                                                                                                                                                                                                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `characters`           | Dono, campanha opcional, sistema, nome, retrato, `sheet` (JSON do sistema, até 256 KB; em D&D guarda também os livros usados, `identity.sourcebooks`), `version` (concorrência otimista) e `live_updated_at` (sinal para o Realtime). O dono precisa ser **jogador** da campanha: mestres usam NPCs e monstros (gatilho, SQLSTATE `CVGMC`). |
| `character_resources`  | Trilhas como vida, dados de vida, espaços de magia, usos e moedas: `current`, `max`, `temp`, `recovery` (`manual`, `short_rest`, `long_rest`) e `display`. Chave única `(character_id, key)`.                                                                                                                                               |
| `character_conditions` | Uma linha por condição ativa, com `level` opcional (por exemplo, Exaustão) e `rounds_remaining` (rodadas restantes, de 1 a 10.000; `null` dura até ser removida).                                                                                                                                                                           |
| `character_items`      | Inventário: categoria, quantidade, peso, descrição, notas, `is_equipped` e `data` por sistema.                                                                                                                                                                                                                                              |
| `character_abilities`  | Traços de espécie, talentos, características de classe, magias e ataques (`kind`), com `data` por sistema e vínculo opcional a uma trilha de usos.                                                                                                                                                                                          |
| `character_events`     | Histórico de evolução imutável (subida de nível, XP, marcos, notas).                                                                                                                                                                                                                                                                        |
| `character_snapshots`  | Cópias automáticas da ficha: no máximo uma a cada 10 minutos, mantendo as 30 mais recentes.                                                                                                                                                                                                                                                 |

### Biblioteca, sessões e combate

| Tabela                                | Descrição                                                                                                                                                                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `creatures`                           | NPCs e monstros reutilizáveis da campanha: perfil público (nome, subtítulo, descrição, imagem) e `visibility` (`gm` ou `members` = revelado).                                                                                                            |
| `creature_gm_data`                    | 1:1 com `creatures`: estatísticas, observações e **segredos**. Só mestres leem e escrevem.                                                                                                                                                               |
| `sessions`                            | `number` sequencial por campanha (gatilho com trava), título, data, `status`, `is_published`, `recap` e `version`. Só uma sessão pode estar `in_progress` por campanha.                                                                                  |
| `session_blocks`                      | Roteiro: `type` (13 tipos), `position` (`double precision`), `visibility` (`members`/`gm`), `data` (JSON validado por tipo) e `schema_version`. `gm_note` é sempre privado.                                                                              |
| `session_entities`                    | **Instâncias** de NPCs e monstros na cena, com vida, CA, iniciativa, condições (e `condition_rounds`, as rodadas restantes de cada uma) e notas próprias. A instância copia os valores do registro-base; alterar uma não afeta o registro nem as outras. |
| `encounters` / `encounter_combatants` | Combate: rodada, combatente ativo, iniciativa, desempate e derrotado. Cada combatente vem de uma instância da cena ou de um personagem da campanha.                                                                                                      |

### Integridade entre campanhas

As tabelas filhas de campanha usam **chaves estrangeiras compostas** `(id, campaign_id)`. Isso
impede, no próprio banco, que um bloco aponte para a sessão de outra campanha ou que um
combatente use a instância de outra cena. Gatilhos também verificam que um personagem só entra
numa campanha do mesmo sistema da qual o dono participa, e que só entra em combates da própria
campanha.

## Funções expostas (RPC)

| Função                                                                                                | Uso                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_invite_preview(code)`                                                                            | Prévia do convite. Os detalhes da campanha só aparecem se o convite for utilizável.                                                                                    |
| `accept_campaign_invite(code)` / `decline_campaign_invite(code)`                                      | Aceitar (com trava e verificação de limite) ou recusar um convite.                                                                                                     |
| `revoke_campaign_invite(id)` / `get_my_pending_invites()`                                             | Revogar um convite / listar os convites pessoais pendentes do usuário.                                                                                                 |
| `remove_campaign_member`, `leave_campaign`, `set_campaign_member_role`, `transfer_campaign_ownership` | Gestão de participantes.                                                                                                                                               |
| `archive_campaign` / `unarchive_campaign`                                                             | Arquivar (revoga os convites pendentes) e desarquivar.                                                                                                                 |
| `create_character`                                                                                    | Cria o personagem com trilhas, inventário (`p_items`, até 200) e habilidades, magias e ataques (`p_abilities`, até 300, ligados às trilhas pela chave) numa transação. |
| `set_character_campaign`                                                                              | Vincula ou desvincula um personagem de uma campanha (só o dono).                                                                                                       |
| `adjust_character_resource` / `take_character_rest` / `adjust_item_quantity`                          | Dano, cura, gasto e descanso, de forma atômica.                                                                                                                        |
| `adjust_session_entity_hp`                                                                            | Dano e cura de instâncias da cena.                                                                                                                                     |
| `tick_character_conditions(id, rodadas)` / `tick_session_entity_conditions(id, rodadas)`              | Passam rodadas nas condições de um personagem ou de uma instância da cena (fim do turno), removem as que terminam e devolvem as chaves delas.                          |
| `add_my_map_area(map, area)` / `clear_my_map_areas(map)`                                              | Jogador põe (validada no banco) ou tira as próprias áreas de magia do mapa ativo. `SECURITY DEFINER`, confere a participação.                                          |
| `list_orphan_media(horas, limite)`                                                                    | Arquivos órfãos com mais de N horas. Só a chave secreta executa.                                                                                                       |
| `duplicate_session` / `reorder_session_blocks`                                                        | Duplicar um roteiro e renumerar os blocos.                                                                                                                             |

As funções de personagem, cena e roteiro são `SECURITY INVOKER`, então as policies continuam
valendo. As de convite e participantes são `SECURITY DEFINER` e verificam o papel explicitamente.

## Arquivamento e exclusão

- **Arquivar** uma campanha a deixa somente leitura: as funções `can_manage_campaign` e
  `can_participate` exigem `status = 'active'`. Os dados são preservados, os convites
  pendentes são revogados e é possível desarquivar.
- **Excluir** uma campanha é definitivo, exige confirmação na interface e só o dono pode
  fazê-lo. Em cascata, remove sessões, blocos, biblioteca, cena, combates, anotações e
  participações. **Os personagens não são excluídos**: só se desvinculam
  (`on delete set null`). A mídia da campanha é removida do Storage pela aplicação.
- **Remover um participante** (ou sair da campanha) desvincula os personagens dele, que
  continuam pertencendo ao jogador.
- **Excluir a conta** (Edge Function `delete-account`, pelo Perfil) remove em cascata o perfil,
  as campanhas próprias e os personagens. Por isso a função **recusa** enquanto a pessoa for dona de
  campanhas com outros participantes (é preciso transferir antes). As imagens que sobram ficam
  órfãs e saem na limpeza semanal.
- **Arquivos órfãos**: a Edge Function `cleanup-orphans` apaga, pela API do Storage, o que
  `list_orphan_media` lista (24 h de folga para envios em andamento), toda segunda-feira pelo
  workflow `cleanup-orphans.yml`. Um novo lugar que guarde caminhos de arquivo precisa entrar na
  lista de referências dessa função.

## Concorrência

Os detalhes estão em [`ARCHITECTURE.md`](ARCHITECTURE.md#concorrência-e-persistência). Em resumo:
versão otimista em fichas, sessões, anotações e encontros; funções atômicas para vida, recursos
e quantidades; e travas consultivas (`pg_advisory_xact_lock`) para numerar sessões e checar
limites sem condição de corrida.

## Seed de demonstração

`supabase/seed.sql` roda **apenas localmente** (`supabase db reset`). Ele cria duas contas
(`mestre.demo@codexveil.dev` e `jogadora.demo@codexveil.dev`, senha `Codexveil123`) e uma
campanha com registros identificados pelo prefixo `[DEMO]`. `supabase db push` nunca aplica o
seed. Um teste (`packages/database/test/seed.test.ts`) garante que ele continua válido.

## Como evoluir o esquema sem perder dados

1. Crie uma nova migração: `pnpm exec supabase migration new <nome>`.
   **Nunca edite uma migração que já foi aplicada em algum ambiente.**
2. Prefira mudanças aditivas: nova coluna com `default`, nova tabela, novo valor de enum.
   Para renomear ou remover algo, faça em duas etapas: adicione o novo, migre os dados e
   atualize os apps; só numa migração posterior remova o antigo.
3. Toda tabela nova precisa de RLS habilitado, policies, GRANTs explícitos e testes em
   `packages/database/test/rls/`.
4. Regenere os tipos com `pnpm db:types`. O comando aplica as migrações no PGlite e gera
   `packages/database/src/types.gen.ts` sem Docker, e um teste falha se os tipos estiverem
   desatualizados.
5. Rode `pnpm check` e, no ambiente remoto, `pnpm exec supabase db push`.
6. Mudanças na estrutura da ficha (`sheet`) não precisam de migração SQL: aumente
   `sheetSchemaVersion` no módulo do sistema e trate a conversão em `parseSheet`.
   O mesmo vale para `schema_version` dos blocos de roteiro.

Para backups e restauração, veja [`DEPLOY.md`](DEPLOY.md#6-migrações-e-backups-em-produção).

## Terceira rodada (2026-10-17)

| Migração                            | O que cria                                                                                                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261017140000_campaign_items`     | `campaign_items`: itens do mestre (ou copiados do SRD, `srd_name`), revelados com `visibility`; até 500 por campanha.                                                                              |
| `20261017140100_dice_rolls`         | `dice_rolls` + `roll_dice()` (SECURITY DEFINER): o servidor sorteia; 200 rolagens por campanha; Realtime.                                                                                          |
| `20261017140200_turns`              | Modo e ordem em `encounters`; `sort_order`, `is_hidden`, `turn_state` em `encounter_combatants`; padrões em `campaigns`; `campaign_turns` (resumo para jogadores, mantido por gatilhos; Realtime). |
| `20261017140300_push_notifications` | `push_tokens` + `register_push_token()`; `session_notifications` (gravada só pela Edge Function `notify-session`).                                                                                 |

## Quarta rodada (2026-10-18)

Migração `20261018120000_gameplay_turns.sql`:

- `turn_actions` (ações do turno, com alvo e rolagem; ocultas só para o mestre; no Realtime).
- `perform_turn_action`, `end_turn` e `campaign_session_in_progress` (RPC; membros sabem se a
  sessão começou mesmo sem ela estar publicada).
- Gatilho `dice_rolls_require_session`: jogadores só rolam com sessão em andamento (`CVSES`).
- Índices únicos `characters_one_per_player_idx` e `campaign_notes_one_pinned_idx` (duplicatas
  antigas são desvinculadas/desafixadas antes).

Migração `20261023100000_session_attendance.sql`: tabela `session_attendance` (presença: `yes`/`no`
por pessoa e sessão; membros leem; cada um responde só por si, em sessão agendada não iniciada).

Migração `20261030130000_tavern_images_tomo.sql`: `tavern_messages.image_path` (pasta `tavern/` do
bucket; leitura de quem lê a mensagem) e `from_tomo`; `tavern_tomo_reply` grava a resposta do Tomo
em nome de quem chamou; a limpeza de órfãos considera as imagens da Taverna.

Migração `20261030120000_tavern.sql`: tabela `tavern_messages` (mensagem de campanha ou direta para
um amigo; lidas só nas últimas 24 horas; o gatilho `tavern_messages_cleanup` apaga as vencidas a
cada mensagem nova; publicada no Realtime).

Migração `20261030110000_money_log.sql`: tabela `character_money_log` (gastos e recebimentos com
valor, saldo e descrição; quem vê a ficha lê) e `record_money(personagem, moeda, valor, descrição)`,
que altera o saldo e registra na mesma transação (recusa saldo negativo).

Migração `20261030100000_notes_individual.sql`: anotações só individuais (`visibility = 'author'`
obrigatório; leitura, remoção e imagens só do autor).

Migração `20261027120000_friends_and_shares.sql`: `profiles.friend_code` (8 caracteres, único);
tabela `friendships` (pedido `pending` ou `accepted`, um registro por par; as duas pessoas leem e
qualquer uma desfaz) e as funções `request_friend(código | id de quem já joga junto)` e
`accept_friend`. Amigos e pedidos veem o perfil público um do outro. `campaign_invites.invited_user_id`
e `invite_friend_to_campaign` criam convite pessoal para um amigo sem expor o e-mail; os convites
pendentes passam a incluir esses. Tabela `character_shares`: o dono deixa amigos verem a ficha
(somente leitura; deixa de valer se a amizade for desfeita); `can_view_character` e a leitura de
`characters` passam a considerar o compartilhamento.

Migração `20261027110000_boards_gm_only_images.sql`: quadros passam a ser só do mestre (sai
`visible`; jogadores não leem); imagens dos quadros em `campaigns/<id>/boards/<arquivo>` (envio por
quem gerencia a campanha); `list_orphan_media` considera as imagens dos quadros.

Migração `20261027100000_campaign_boards.sql`: tabela `campaign_boards` (quadros livres do
mestre; `items` é a lista JSON de blocos, até 500 e 512 KB; `visible` mostra ao grupo, só leitura;
`version` impede que duas abas sobrescrevam uma à outra). Só o mestre cria, altera e apaga. Um item
`character` guarda `creatureId` ou `characterId`: é por ele, pelos blocos de personagem do roteiro e por
`session_cast` que o elenco da sessão se forma (`listSessionCastReferences`).

Migração `20261026140000_creation_questions.sql`: `campaigns.creation_questions` (até 20
perguntas do mestre, cada uma com até 300 caracteres) e a tabela `character_answers` (respostas do
jogador, com a pergunta junto; leem só o dono do personagem e o mestre). Uma verificação adiada em
`characters` (`characters_require_creation_answers`, código 23514, dica `CVQUE`) recusa o personagem
que entra numa campanha com perguntas sem responder todas. `create_character` ganhou `p_answers`, e
`set_character_campaign_with_answers` vincula um personagem existente gravando as respostas.

Migração `20261026130000_creature_revealed_stats.sql`: `creatures.revealed_stats` (chaves do bloco
de estatísticas liberadas aos jogadores; só o mestre altera) e `creature_revealed_stats(id)`
(SECURITY DEFINER: devolve aos membros só essas chaves, de registros revelados ao grupo).

Migração `20261026120000_t20_attribute_rolls.sql`: tabela `t20_attribute_rolls` (rolagem de
atributos do Tormenta20 pendente por pessoa; só leitura da própria) e as funções
`t20_attribute_dice()` (sorteia no banco pela regra do livro, guarda e devolve sempre o mesmo
resultado) e `consume_t20_attribute_dice()` (chamada ao criar o personagem). A criação no site
confere se os valores da ficha batem com a rolagem do servidor.

Migração `20261023120000_assistant_usage.sql`: tabela `assistant_usage` (perguntas por pessoa e
dia, UTC; a pessoa só lê a própria linha) e a função `consume_assistant_question()` (SECURITY
DEFINER, limite fixo de 30 por dia; devolve quantas restam ou -1). As conversas não são gravadas. **Sem uso desde 2026-10-23** (o responsável tirou o limite; a rota
não chama mais a função).

Migração `20261023110000_character_token_image.sql`: `characters.token_path` (imagem do token no
mapa; mesma pasta do retrato).

Foto da montaria do Som das Seis (2026-12-19, sem migração): o caminho fica na ficha
(`sheet.mount.imagePath`, validado como `characters/{id}/{arquivo}`), e o arquivo vai para a mesma
pasta do retrato, com as mesmas políticas: envia quem edita a ficha; lê quem vê o personagem e os
participantes da campanha (como o token). `uploadCharacterImage` envia para a pasta, e
`removeCharacterMedia` apaga a pasta inteira depois de excluir o personagem (retrato, token e montaria).

Migração `20261021140000_map_tools.sql`: `session_maps.fog_auto_reveal`, `areas` (áreas de magia do
mestre) e `drawings` (desenhos e anotações públicos); tabela `session_map_secrets` (desenhos só do
mestre; RLS sem acesso para jogadores).

Migração `20261021130000_token_images.sql`: `map_tokens.image_path` (imagem própria do token em
`campaigns/{id}/maps/`; jogador lê só a de token visível do mapa ativo). Paredes com estilo:
`session_maps.walls` guarda `[x1, y1, x2, y2, "estilo"]`.

Migração `20261021110000_session_maps.sql` (grade da sessão): tabelas `session_maps` e
`map_tokens`, RLS (jogador: mapa ativo e tokens não ocultos), índice de um mapa ativo por
campanha, RPC `move_my_token` e leitura de `campaigns/{id}/maps/*` só do mapa ativo para jogadores.
Névoa (`fog_revealed`) e paredes (`walls`) ficam em JSON no próprio mapa.

Ícones e texturas de chão também usam `session_maps.drawings`: ícones são elementos vetoriais com
tipo e posição; texturas são retângulos compactos por material. Itens “só eu vejo” continuam em
`session_map_secrets.drawings`, protegidos pela RLS existente. Não foi necessária coluna nem
migração nova; a gravação respeita o `GRANT UPDATE (drawings)` já aplicado.

Migração `20261021100000_creature_size.sql` (+ `20261021100100_creature_size_grants.sql`):
`creatures.size` (`tiny`…`gargantuan`, padrão `medium`), lido pela grade da sessão; o bloco do
mestre nasce com o porte e, no D&D, mudar `stats.size` atualiza `creatures.size` (gatilho
`creature_gm_data_sync_size`).

Migração `20261223100000_gm_dice_key_scopes.sql`: `campaign_members.dice_id` (dado salvo que o mestre usa
naquela campanha; `null` é o padrão do perfil, e apagar o dado volta a ele) com a RPC
`set_my_campaign_dice(campaign, dice)`, só para mestre e só com dado próprio; e a RPC
`add_api_key_scopes(key, scopes)`, que soma permissões a uma chave ativa do dono, nunca pela própria chave.

Migração `20261020180000_dice_color_per_session.sql`: gatilho `sessions_reset_dice_colors` apaga
`campaign_members.dice_color` da campanha quando uma sessão começa ou termina.

Migração `20261020170000_dice_color_required.sql`: cor única por campanha (índice
`campaign_members_dice_color_unique_idx`), `set_my_dice_color` exige que um mestre já tenha cor
(jogadores) e recusa cor repetida ou vazia (`CVCOR`), e o gatilho `dice_rolls_require_color`
impede rolar sem cor.

Migração `20261020160000_dice_colors.sql`: `campaign_members.dice_color` (`#rrggbb`) e RPC
`set_my_dice_color(campaign, color)` (SECURITY DEFINER; só altera a própria participação).

Migração `20261020150000_custom_actions.sql`: `campaigns.custom_actions` (lista JSON de ações
criadas pelo mestre, até 40; só o mestre atualiza).

Migração `20261020140000_session_mode.sql`: `sessions.mode` (`presencial`/`online`; online nunca
com `physical_dice`, por CHECK) e `campaign_session_state` passa a devolver `mode`.

Migração `20261020130000_level_grants.sql` (subida de nível na campanha): `characters.granted_level`
(nível liberado pelo mestre, só muda pela RPC `grant_character_level`); gatilho
`characters_level_guard` impede o jogador de passar do nível liberado (SQLSTATE `CVLVL`); com
nível liberado pendente, o dono salva a ficha e cria as habilidades do nível mesmo com a edição de
fichas bloqueada (`private.has_pending_level`, `private.sheet_level`). Testes em
`test/rls/level-grants.test.ts`.

Migração `20261020120000_session_reveal.sql` (aba Sessão): blocos de roteiro novos nascem
privados (`visibility` padrão `gm`) e `session_blocks` e `sessions` entram no Realtime (o RLS
continua valendo: jogadores só recebem blocos públicos de sessões publicadas).

Migração `20261018140000_book_packs.sql`: `book_packs` (livro importado: dono, `book_key`,
nome, categoria, edição, contagem por tipo e `is_ready`) e `book_entries` (`kind`, `key`, `name`,
`data` JSON de até 128 KB). Limites de 40 livros por usuário e 6.000 entradas por livro. Leitura:
o dono e os participantes das campanhas do dono cujo `character_rules.sourcebooks` contém o
`book_key` (só livros prontos). Escrita: só o dono.

Migração `20261018130000_physical_dice.sql`: coluna `sessions.physical_dice` (padrão `false`),
RPC `campaign_session_state` (`{ playing, physicalDice }`, só membros) e `perform_turn_action`
recriada com `p_manual_total` (em sessão presencial não chama `roll_dice` e grava o total anotado
com `roll_detail = 'Dado físico'`).

## Assimilação RPG (`20261030140000_assimilacao.sql`)

Registra `assimilacao` em `rpg_systems`, acrescenta os tipos de entrada de livro `characteristic`,
`assimilation`, `artifact` e `event`, e deixa os jogadores das campanhas lerem Características,
cartas de Assimilação e Artefatos dos livros liberados (Eventos só para o mestre).

## Conflitos e baralhos do Assimilação (`20261030150000_conflict_objectives.sql`)

- `conflict_objectives`: Objetivos do Conflito (nome, tipo, Sucessos necessários e acumulados,
  visível). Mestres leem e escrevem; membros leem os visíveis. Publicada no Realtime.
- `card_decks`: monte e cartas compradas dos baralhos (`assimilation`, `event`) e a carta mostrada
  (`shown`, com nome e texto). Só mestres leem e escrevem; membros leem a carta mostrada por
  `public.campaign_shown_cards(campanha)`.

## NPCs fora de Meus personagens (`20261102100000_npc_listing.sql`)

`characters.npc_listed` (padrão falso): um NPC de campanha (`npc_campaign_id`) só aparece em "Meus
personagens" quando o dono liga a opção, por `public.set_character_npc_listed(ficha, mostrar)`.

## Call: campanha obrigatória e "quem está falando" (2026-11-02)

- `call_rooms`: gatilho `call_rooms_require_campaign` recusa sala nova sem `campaign_id`.
- `call_participants.speaking_as` (texto, opcional): rótulo das falas do mestre. Só muda pela
  função `set_call_speaker(room, label)`, permitida apenas ao mestre aprovado na sala.
- `fill_transcript_segment`: fala do mestre usa `speaking_as` (ou "Mestre"); jogador continua com
  o personagem dele. `join_call_room` mantém o personagem gravado ao reconectar.

## Mapa: condições, luz e escuridão; call esquecida (2026-11-02)

- `map_tokens.conditions` (jsonb, validado): `[{key, rounds?, level?}]`; o catálogo fica em
  `packages/domain`. Gatilho `encounters_tick_map_token_conditions` reduz `rounds` na troca de
  rodada e tira a condição ao zerar.
- `session_maps.illumination` (`bright`/`dim`/`dark`) e `session_maps.lights` (tochas e lanternas
  com raios de luz plena e penumbra).
- `map_tokens.darkvision_radius`, `light_bright_radius`, `light_dim_radius`.
- `close_idle_call_rooms()`: encerra salas sem entrada/saída há 6 h; chamada ao listar as salas.

## Call: sessões de presença e consumo mensal (`20261103100000_call_presence_usage.sql`)

- `call_presence` registra cada conexão aprovada (`room_id`, `user_id`, `started_at`,
  `last_seen_at`, `ended_at`). Há no máximo uma sessão aberta por pessoa/sala; o próprio usuário
  lê apenas as próprias linhas e não escreve diretamente.
- `start_call_presence`, `heartbeat_call_presence` e `end_call_presence` são RPCs
  `SECURITY DEFINER` que repetem autenticação, aprovação e estado da sala. `leave_call_room` e o
  encerramento da sala também fecham sessões abertas.
- `call_usage_month()` devolve somente `used_minutes` e o início do mês corrente em
  `America/Sao_Paulo`. A soma recorta cada intervalo à janela do mês e termina sessões abertas no
  menor valor entre último heartbeat, `call_rooms.ended_at` e agora. Sobreposições entre
  participantes são somadas, pois representam minutos de participante.
- `close_idle_call_rooms()` passa a considerar o último heartbeat e mantém o encerramento
  automático de seis horas. O backfill usa apenas o último `joined_at` conhecido, pois o modelo
  anterior sobrescrevia esse campo a cada reconexão.
- Em 2026-11-03 a migração passou primeiro no dry-run. Uma verificação posterior encontrou a versão
  `20261103100000` já registrada no histórico remoto; esta rodada não executou aplicação.

## Call: retenção das falas (`20261103110000_call_transcript_retention.sql`)

- `purge_expired_call_transcripts()` apaga somente `transcript_segments` quando a sala está
  encerrada e `ended_at` completou 24 horas. A sala, presenças e `session_highlights` não são
  removidos. A função não devolve falas nem contagem.
- `list_recent_ended_calls()` entrega somente metadados das calls ainda dentro da janela para quem
  satisfaz a mesma regra de leitura da transcrição: dono, participante aprovado ou mestre da
  campanha. O início usa a primeira `call_presence`, com `created_at` como fallback.
- `session_transcript_expired(session)` permite ao mestre diferenciar uma sessão nunca transcrita
  de outra cujas falas já venceram, sem revelar o conteúdo apagado.
- A função de purge é chamada oportunisticamente pelas consultas e, após a publicação do código de
  infraestrutura, pela Edge Function agendada de hora em hora.
- O teste PGlite preserva call recente, call ativa e destaque, apaga a call de 25 h e mantém RLS
  contra não participante.
- O dry-run de 2026-11-03 informou que o remoto já estava em dia e `migration list` mostrou esta
  versão registrada. Nenhum `db push` sem `--dry-run` foi executado nesta rodada.

## Agenda da campanha (2026-11-02)

- `schedule_polls` (campanha, sessão opcional, título, `open`/`closed`, opção escolhida),
  `schedule_options` (datas) e `schedule_votes` (`yes`/`maybe`/`no` por membro e data).
- Escritas só por funções: `create_schedule_poll` (mestre, 1–10 datas), `vote_schedule` (membro,
  votação aberta) e `confirm_schedule` (mestre; grava `sessions.scheduled_at` quando há sessão).
  O mestre também apaga a votação (política de delete).

Migração `20261110100000_handouts_and_portraits.sql`: tabela `campaign_handouts` (revelações do
mestre; leitura por `private.can_read_handout_row`, escrita por quem gerencia a campanha;
Realtime), coluna `characters.share_portrait`, `list_party_faces` respeitando a escolha (cai no
token), política de leitura dos retratos atualizada, e `can_read/can_write_campaign_media` e
`list_orphan_media` cobrindo `handouts/`.

Migrações de 2026-11-11: `list_character_token_images` (imagem do token sem abrir a ficha) e
`private.can_read_character_image`, que substitui as políticas de leitura de retrato/token no
Storage (antes elas dependiam do RLS de `characters` e falhavam com as fichas ocultas).

Migração `20261114100000_session_check_block.sql`: valor `check` em `session_block_type`, validação
em `private.is_valid_block_data` (`skill`, `dc`, `expression`, `result`; recusa `note`) e
`grant insert (revealable)` em `session_blocks`.

Migração `20261115100000_dice_auras.sql`: `profiles.creator_features` (sem grant de update ao usuário), `user_dice.aura` (sangue, tempestade, gelo, arcana, sombra, sagrada) e gatilhos `user_dice_aura_guard` e `profiles_dice_aura_guard`.

Migração `20261115110000_dice_auras_more.sql`: auras novas em `user_dice.aura` (engrenagens `gears`, floresta `forest`, fogo `fire`, dragão `dragon`) e tabela `dice_aura_grants` (`user_id`, `aura`, `granted_by`), com a função `private.can_use_aura` (criador usa todas; os demais, as liberadas) usada pelos gatilhos de aura, e o gatilho `dice_aura_grant_revoked`, que tira a aura dos dados do amigo quando a liberação é retirada.

Migração `20261115120000_dice_aura_no_dragon.sql`: remove a aura `dragon` (dados, preferências e liberações que a usavam ficam sem aura; as listas aceitas em `user_dice` e `dice_aura_grants` deixam de incluí-la).

Migração `20261115130000_dice_aura_skeleton.sql`: aura `skeleton` aceita em `user_dice.aura` e `dice_aura_grants.aura`.

Migração `20261115140000_dice_auras_eight.sql`: auras `cosmic`, `tarot`, `glitch`, `ink`, `abyss`, `time`, `gold` e `frog` aceitas em `user_dice.aura` e `dice_aura_grants.aura`.

Migração `20261115150000_dice_auras_seven.sql`: auras `vampire`, `bard`, `rainbow`, `poison`, `cat`, `meteor` e `party` aceitas em `user_dice.aura` e `dice_aura_grants.aura`.

Migração `20261115160000_dice_aura_wind.sql`: auras `wind` (vento) e `ritual` aceitas em `user_dice.aura` e `dice_aura_grants.aura`.

Migração `20261115170000_transcript_server_clock.sql`: `private.fill_transcript_segment` passa a usar o relógio do servidor (`ended_at = now()`, `started_at = now() - duração medida no navegador`, até 2 min), para as falas de pessoas com relógios diferentes ficarem na ordem. Migração `20261115180000_dice_aura_claw.sql`: aura `claw` (garras).

Migração `20261115190000_dice_auras_ten.sql`: auras `necro`, `pirate`, `samurai`, `kaiju`, `cyber`, `werewolf`, `siren`, `alchemy`, `ghost` e `bees`.

Migração `20261116100000_dice_aura_haki.sql`: auras `haki` e `cthulhu`; a aura `bees` sai (dados, preferências e liberações que a usavam ficam sem aura).

Migração `20261116110000_dice_auras_nine.sql`: auras `sungod`, `heaven`, `tarrasque`, `purple`, `wheel`, `capture`, `darklord`, `notebook` e `orbs`.

Migração `20261121100000_reactivate_dice_auras.sql`: as 15 auras "Em breve" voltam (lista aceita completa e `private.can_use_aura` sem a lista de exceções).

Migração `20261122140000_dice_aura_retro.sql`: aura `retro`; `preferences.auraArt` e `preferences.auraSound` (imagem e som próprios do crítico, conta de criador); bucket `campaign-media` aceita MP3/OGG/WAV/M4A; pasta `users/{conta}/sounds/` com políticas (dono envia e apaga, colegas de campanha leem); `list_orphan_media` conta essas imagens e sons. Migração `20261122150000_move_my_token_null_fix.sql`: corrige `move_my_token`.

- `20261122160000_aura_art_gif.sql`: bucket `campaign-media` aceita `image/gif`; `private.aura_art_owner` e regras para `users/<conta>/auras/` (dono envia/apaga, colegas de campanha leem).

## Corpo, veículos, lore e subgrupos (`20261224100000_bodies_vehicles_lore.sql`)

- `campaign_notes.visibility` aceita `author` (só quem escreveu) e `gm` (os mestres). A restrição passou a se chamar
  `campaign_notes_private`.
- `library_folders.parent_id`: um nível de subgrupo, do mesmo tipo. Apagar o grupo de fora solta os de dentro.
- `body_transfers`: histórico da transferência de corpo com a ficha de antes. Escrita só por `apply_body_transfer` e
  `revert_body_transfer`, que conferem mestre e versão da ficha.
- `list_vehicle_recipients` e `transfer_vehicle`: passam o veículo entre fichas numa transação, com id novo.
- Gatilho `characters_00_fields`: app antigo que grava sem `vehicles` não apaga a lista, e só o mestre muda `vessel`.
- `cp_humanity_max` soma o limite extra do corpo projetado.

## Grupos com itens e PDF no Quadro (`20261225100000_group_items_board_pdf.sql`)

- `library_entries`: um `grupo` também aceita `item_id`. O mestre pode trocar `creatures.kind`.
- `campaign_handouts.file_path` e `file_name`: PDF da revelação, sempre da própria campanha.
- Bucket privado `campaign-files` (só PDF, até 20 MB). Acesso em `SECURITY.md`.
- `api_file_upload_permit`, `api_file_read_permit` e `api_file_delete_permit`: licença curta, de um arquivo só, para a API.
- `list_orphan_files` (só `service_role`): PDFs sem uso, para a função `cleanup-orphans`.

## Quadro ao vivo, sessão extra e música (`20261226100000_board_live_extra_music.sql`)

- `sessions.is_extra`: a extra fica com `number` nulo; as comuns seguem a contagem sem buraco.
- `campaign_boards` e `campaign_music` entram no tempo real (o RLS continua valendo).
- Imagem de `campaigns/<campanha>/boards/` só é lida pelo jogador quando está num mapa que ele pode ver.
- `spotify_accounts`: conexão de cada conta. `sealed` já chega cifrado; só o dono lê, e `user_id` não pode ser alterado.
- `campaign_music`: uma faixa por campanha. Participantes leem; só `play_music` e `control_music` (mestre) mudam.
  `current_music` devolve a posição pela hora do banco.
- `20261226110000_extra_session_call_label.sql`: "Sessão extra" na lista de calls encerradas.

Aplicadas no projeto CODEXVEIL em 2026-12-22, depois do dry-run.

## Vídeo no Quadro pela API (`20261227100000_api_board_video.sql`)

- `api_scope_for`: a chave do Muse alcança `current_cutscene` com `ler` e `play_cutscene` e `control_cutscene` com
  `sessoes`. As funções continuam conferindo se o dono da chave é mestre da campanha.
- Nenhuma tabela nova: o card de vídeo fica em `campaign_boards.items` e aponta para `campaign_videos` pelo id.

Aplicada no projeto CODEXVEIL em 2026-12-22, depois do dry-run.

## Placa, apelido e visual dos veículos (`20261228100000_vehicle_plates.sql`)

Cada item de `characters.sheet.vehicles` (Cyberpunk RED) ganhou quatro campos. Não há tabela nem coluna nova.

- `plate`: placa atual, como `NOA-0942`.
- `plates`: as placas anteriores, `{ plate, at, cost }`, até 50, da mais antiga à mais nova.
- `nickname`: apelido opcional; não substitui `name`, que é o do modelo.
- `look`: `{ color, emblem, plain }`, só aparência.

A migração não altera nenhuma ficha. A leitura do aplicativo dá placa a quem não tem: a que está escrita nas notas
("Placa NOA-0942") ou uma tirada do `id`, sempre a mesma. A próxima gravação da ficha a guarda.

Gatilho `characters_01_vehicle_fields`, antes de atualizar a ficha e depois de `characters_00_fields`. Só olha o veículo que
já tinha placa gravada na mesma ficha, com o mesmo `id`:

- **Veículo volta sem `plate`:** é o aplicativo de antes, que não conhece os campos. Os quatro são recolocados.
- **Placa diferente:** só vale se a antiga estiver em `plates`, como faz a troca paga. Senão, `plate` e `plates` ficam como
  estavam. Isso cobre quem regrava a ficha inteira sem a placa, já que a leitura preencheria outra.
- **Todo o resto passa como veio:** ordem, notas, foto, dinheiro, veículo tirado e veículo novo. `transfer_vehicle` dá outro
  `id` ao veículo e copia todos os campos.
- **Outros sistemas** não são tocados.

**Limite conhecido:** veículo que ainda estivesse no inventário de antes de 21/12/2026 tira a placa de um `id` previsível, e duas
fichas com o mesmo modelo ficariam com a mesma placa. Em 2026-12-23 não havia nenhum assim em produção.

Aplicada no projeto CODEXVEIL em 2026-12-23.

## Atualização automática de livros (`20261216100000_book_updates.sql`)

- `book_entries`: o cliente só insere, e só durante a importação do próprio livro; sem `update` nem
  `delete`. `is_ready` só é marcado por `finish_book_import`.
- `book_packs` ganhou `parser_version`, `patch_version`, `data_version` e, para versões desfeitas,
  `held_parser_version` e `held_patch_version`.
- `book_sources`: arquivo original (caminho, nome, tamanho, SHA-256, `reconstructed`, data). O
  SHA-256 fica nulo quando o arquivo é remontado pelo app, que não tem WebCrypto. `reconstructed`
  também marca a cópia guardada sem as imagens.
- `book_patches`: errata por (`system_id`, `book_key`, `version`). Cada item é
  `{ kind, key, path, from, to }` e só vale se o valor atual for `from`.
- `book_revisions`: versão, motivo (`parser`, `patch` ou `edition`), resumo, `undone_at` e `seen_at`. As
  entradas anteriores ficam em `private.book_revision_undo`, para as três últimas atualizações.
- **Reprocessar:** `begin_book_update` → `stage_book_update` (lotes) → `commit_book_update`. A troca
  acontece numa transação. `cancel_book_update` desiste; um processo abandonado expira em 10 min.
- **Errata:** `publish_book_patch` e `apply_book_patches_to` (só `service_role`);
  `apply_my_book_patches` pega o que faltou. `finish_book_import` já aplica a errata publicada, e o
  reprocessamento a reaplica por cima do arquivo original.
- **Voltar:** `rollback_book_update` desfaz a última atualização, que não volta sozinha. Só uma versão
  mais nova ou `resume_book_updates` retoma.
- **Conteúdo compartilhado** (`content_pack_id`): antes de mudar, o livro é separado da cópia
  compartilhada; depois, volta a ser deduplicado. A mudança de uma pessoa não afeta outra.
- `list_orphan_book_sources`: arquivos sem livro, para a função `cleanup-orphans`.

## Auditoria de 2026-12-26 (`20261229030000` a `20261229061000`)

- **`call_music_pending(room)`:** diz ao mestre quem da Call ainda não conectou o Spotify. Só com a sala ativa e para mestre já aprovado
  nela. Não devolve token nem dado da conta.
- **Humanidade (`20261229050000`):** a atual nunca passa da máxima. O jogador não grava número, perda permanente nem registro: a perda
  do implante é sorteada no banco. Ficha parcial, sem atributos, não corta nada. Nenhuma ficha é regravada pela migração; a que
  estiver acima da máxima se acerta na próxima vez em que for salva.
- **Token sob a névoa (`20261229051000`):** o jogador não recebe token de outra pessoa que está coberto pela névoa. O próprio continua
  vindo.
- **Contagem dos livros:** sai de `book_packs.entry_counts`, que toda a mesa lia, e vai para `book_entry_counts`, uma linha por tipo, com o
  mesmo acesso do conteúdo. São duas partes: `20261229060000` só acrescenta, e `20261229061000` esvazia a coluna antiga e fecha a
  leitura de `entry_total`, `content_bytes` e `content_hash`. A segunda só pode entrar com o site novo no ar.
