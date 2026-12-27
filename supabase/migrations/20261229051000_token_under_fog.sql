-- Token sob a névoa não chega mais ao jogador. Antes o nome dele vinha junto com o mapa e só o
-- desenho o tapava: bastava passar o mouse. O próprio token do jogador continua chegando sempre.
-- Vale também para o app já instalado, que só recebe menos linhas.
create function private.token_out_of_fog(
  p_map_id uuid, p_character_id uuid, p_owner_id uuid, p_x integer, p_y integer, p_size text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.session_maps m
    where m.id = p_map_id
      and m.is_active
      and (
        not m.fog_enabled
        or p_owner_id = (select auth.uid())
        or exists (
          select 1 from public.characters c
          where c.id = p_character_id and c.owner_id = (select auth.uid())
        )
        -- `fog_revealed` guarda os retângulos abertos: [coluna, linha, largura, altura].
        or exists (
          select 1
          from jsonb_array_elements(m.fog_revealed) as opened (area)
          cross join lateral (
            select case p_size when 'large' then 2 when 'huge' then 3 when 'gargantuan' then 4
              else 1 end as side
          ) token
          where p_x < private.cp_int(area -> 0, 0) + private.cp_int(area -> 2, 0)
            and private.cp_int(area -> 0, 0) < p_x + token.side
            and p_y < private.cp_int(area -> 1, 0) + private.cp_int(area -> 3, 0)
            and private.cp_int(area -> 1, 0) < p_y + token.side
        )
      )
  );
$$;
revoke all on function private.token_out_of_fog(uuid, uuid, uuid, integer, integer, text) from public;
grant execute on function private.token_out_of_fog(uuid, uuid, uuid, integer, integer, text)
  to authenticated;

alter policy "Tokens: mestre vê todos, jogadores os visíveis do mapa ativo"
  on public.map_tokens
  using (
    private.is_campaign_gm(campaign_id)
    or (
      not is_hidden
      and private.is_campaign_member(campaign_id)
      and private.token_out_of_fog(map_id, character_id, owner_id, x, y, size)
    )
  );
