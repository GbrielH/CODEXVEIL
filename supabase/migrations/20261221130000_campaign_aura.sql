-- Aura animada do cartão da campanha (2026-12-21, item 20 da rodada).
-- Só o visual: o mestre escolhe, todo participante vê. O UPDATE é por coluna; quem pode atualizar a
-- linha já é limitado pelo RLS da tabela (mestres de campanha ativa).
alter table public.campaigns
  add column aura text
  constraint campaigns_aura_known check (
    aura is null
    or aura in ('dragao', 'tempestade', 'mutacao', 'anomalia', 'vela', 'poeira', 'glitch')
  );

comment on column public.campaigns.aura is
  'Aura animada do cartão da campanha (null = nenhuma). Escolhida pelo mestre.';

grant update (aura) on table public.campaigns to authenticated;
