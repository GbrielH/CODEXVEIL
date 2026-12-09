-- =============================================================================
-- Clima do mapa (2026-12-09): chuva, tempestade, neve, neblina ou cinzas como camada animada sobre
-- o mapa, ligada pelo mestre por cena. Só a escolha fica no banco; o desenho é do site.
-- =============================================================================

alter table public.session_maps
  add column weather text not null default 'none'
    check (weather in ('none', 'rain', 'storm', 'snow', 'fog', 'ash'));

grant update (weather) on table public.session_maps to authenticated;
