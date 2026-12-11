-- O Som das Seis (Ramon Mineiro, regras sob CC BY-SA 4.0). As regras ficam embutidas no módulo
-- `@codexveil/rpg-systems/som-das-seis`, com crédito ao autor; o banco só registra o sistema e as
-- fichas continuam em JSON validado pelo módulo. Nenhum livro precisa ser importado.
insert into public.rpg_systems (id, name, short_name)
values ('som-das-seis', 'O Som das Seis', 'Som das Seis')
on conflict (id) do nothing;
