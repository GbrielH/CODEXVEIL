-- =============================================================================
-- Cyberpunk RED — 2026-12-17
--
-- As regras ficam em `packages/rpg-systems/src/cyberpunk-red`; o banco registra o sistema e os
-- tipos de entrada do pacote importado pelo dono do livro. Nenhum conteúdo do livro entra aqui.
-- Só acrescenta: não altera nem apaga dados existentes.
-- =============================================================================

insert into public.rpg_systems (id, name, short_name)
values ('cyberpunk-red', 'Cyberpunk RED', 'CP RED')
on conflict (id) do nothing;

alter table public.book_entries drop constraint book_entries_kind_check;
alter table public.book_entries add constraint book_entries_kind_check check (kind in (
  'section', 'class', 'subclass', 'species', 'background', 'feat', 'spell', 'spell_list', 'monster', 'magic_item',
  'deity', 'equipment', 'class_option', 'table',
  'characteristic', 'assimilation', 'artifact', 'event',
  'arc_anomaly', 'arc_reality', 'arc_competency', 'anomalous_ability', 'requisition', 'locked_document',
  'tool', 'mission', 'scene', 'point_of_interest', 'creature', 'map', 'handout',
  'cp_role', 'cp_gear', 'cp_cyberware', 'cp_program', 'cp_injury', 'cp_lifepath', 'cp_table', 'cp_gm'
));

-- Jogadores leem papéis, equipamento, cyberware, programas, ferimentos, lifepath e tabelas; o
-- capítulo do mestre (`cp_gm`) fica com o dono e os mestres, como monstros e missões.
create or replace function private.can_read_book_entry(p_pack_id uuid, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.book_packs p
    where (p.id = p_pack_id or p.content_pack_id = p_pack_id)
      and (
        p.owner_id = (select auth.uid())
        or (
          p.is_ready
          and exists (
            select 1
            from public.campaigns c
            join public.campaign_members m on m.campaign_id = c.id and m.user_id = (select auth.uid())
            where c.owner_id = p.owner_id
              and c.character_rules -> 'sourcebooks' ? p.book_key
              and (
                m.role = 'gm'
                or p_kind in (
                  'class', 'subclass', 'species', 'background', 'feat', 'spell', 'spell_list',
                  'deity', 'equipment', 'class_option', 'characteristic', 'assimilation', 'artifact',
                  'arc_anomaly', 'arc_reality', 'arc_competency', 'anomalous_ability', 'requisition',
                  'tool',
                  'cp_role', 'cp_gear', 'cp_cyberware', 'cp_program', 'cp_injury', 'cp_lifepath',
                  'cp_table'
                )
                or (p_kind = 'section' and p.category in ('core', 'player', 'setting'))
              )
          )
        )
      )
  );
$$;
