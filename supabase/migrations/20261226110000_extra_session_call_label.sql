-- Calls encerradas: a sessão extra não tem número, então o rótulo dela não pode concatenar um.
create or replace function public.list_recent_ended_calls()
returns table (
  id uuid,
  slug text,
  title text,
  campaign_name text,
  session_name text,
  started_at timestamptz,
  ended_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.slug,
    r.title,
    c.name,
    case
      when s.id is null then null
      else coalesce('Sessão ' || s.number::text, 'Sessão extra') || ' · ' || s.title
    end,
    coalesce((select min(p.started_at) from public.call_presence p where p.room_id = r.id), r.created_at),
    r.ended_at,
    r.ended_at + interval '24 hours'
  from public.call_rooms r
  join public.campaigns c on c.id = r.campaign_id
  left join public.sessions s on s.id = r.session_id
  where r.status = 'ended'
    and r.ended_at is not null
    and r.ended_at > now() - interval '24 hours'
    and r.ended_at <= now()
    and (
      private.can_access_call_content(r.id)
      or private.can_edit_transcript(r.id)
    )
  order by r.ended_at desc;
$$;
