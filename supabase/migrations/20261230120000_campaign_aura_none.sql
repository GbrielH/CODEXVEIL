-- Aura da campanha: sem escolha (null) passa a valer o efeito do sistema; 'nenhuma' desliga.
-- Só a restrição muda: nenhuma linha é alterada e os valores já gravados continuam aceitos.
alter table public.campaigns
  drop constraint campaigns_aura_known,
  add constraint campaigns_aura_known check (
    aura is null
    or aura in (
      'dragao', 'tempestade', 'mutacao', 'anomalia', 'vela', 'poeira', 'glitch', 'nenhuma'
    )
  );

comment on column public.campaigns.aura is
  'Aura animada da campanha (null = a do sistema; nenhuma = sem efeito). Escolhida pelo mestre.';
