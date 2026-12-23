-- Veículos com placa, apelido e visual (Cyberpunk RED).
--
-- Os campos novos moram na própria ficha (`sheet.vehicles[]`): `plate`, `plates`, `nickname`, `look`.
-- Nenhuma ficha é alterada aqui: a leitura dá placa a quem não tem e a próxima gravação a guarda.
-- O gatilho cuida de duas coisas, em cada veículo que já tinha placa gravada:
--   1. O aplicativo de antes não conhece esses campos e os apagaria ao salvar: eles voltam.
--   2. A placa não muda sozinha. Quem regrava a ficha inteira sem a placa recebe outra na leitura;
--      só vale a troca que deixa a placa antiga no histórico, como faz o serviço de troca.
create function private.characters_keep_vehicle_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.system_id <> 'cyberpunk-red'
    or jsonb_typeof(new.sheet -> 'vehicles') is distinct from 'array'
    or jsonb_typeof(old.sheet -> 'vehicles') is distinct from 'array'
    or new.sheet -> 'vehicles' = old.sheet -> 'vehicles'
  then
    return new;
  end if;
  new.sheet := new.sheet || jsonb_build_object('vehicles', coalesce((
    select jsonb_agg(
      case
        when before.item is null then items.item
        when not items.item ? 'plate' then items.item || jsonb_strip_nulls(jsonb_build_object(
          'plate', before.item -> 'plate',
          'plates', before.item -> 'plates',
          'nickname', before.item -> 'nickname',
          'look', before.item -> 'look'))
        when items.item -> 'plate' <> before.item -> 'plate'
          and items.item -> 'plates' @> jsonb_build_array(
            jsonb_build_object('plate', before.item -> 'plate'))
          then items.item
        else items.item || jsonb_build_object(
          'plate', before.item -> 'plate',
          'plates', coalesce(before.item -> 'plates', '[]'::jsonb))
      end
      order by items.position)
    from jsonb_array_elements(new.sheet -> 'vehicles') with ordinality as items (item, position)
    left join lateral (
      select olds.item
      from jsonb_array_elements(old.sheet -> 'vehicles') as olds (item)
      where olds.item ->> 'id' = items.item ->> 'id' and olds.item ->> 'plate' <> ''
      limit 1
    ) as before on true
  ), '[]'::jsonb));
  return new;
end;
$$;
revoke all on function private.characters_keep_vehicle_fields() from public;
-- Depois de `characters_00_fields`, que devolve a lista inteira quando ela falta.
create trigger characters_01_vehicle_fields
  before update of sheet on public.characters
  for each row execute function private.characters_keep_vehicle_fields();
