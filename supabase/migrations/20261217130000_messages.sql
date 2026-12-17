-- VESTY : messagerie entre amis (onglet Messages).
--
-- On ne peut écrire qu'à un ami (amitié existante dans public.friendships) et on ne lit que ses propres
-- conversations. Comme pour les amis, aucune écriture directe : tout passe par les fonctions ci-dessous
-- (security definer), qui vérifient auth.uid(). Retirer un ami ne supprime pas l'historique, mais
-- empêche de lui écrire.
--
-- Dépend de 20261217120000_friends.sql.

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  sender     uuid not null references auth.users (id) on delete cascade,
  recipient  uuid not null references auth.users (id) on delete cascade,
  body       text not null default '' check (char_length(body) <= 1000),
  -- Un look envoyé dans la conversation (même format léger que la tenue partagée).
  outfit     jsonb check (outfit is null or (jsonb_typeof(outfit) = 'object' and octet_length(outfit::text) <= 120000)),
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  constraint messages_not_self check (sender <> recipient),
  constraint messages_not_empty check (char_length(trim(body)) > 0 or outfit is not null)
);
create index if not exists messages_pair on public.messages (least(sender, recipient), greatest(sender, recipient), created_at desc);
create index if not exists messages_unread on public.messages (recipient) where read_at is null;

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
drop policy if exists "messages: mine" on public.messages;
create policy "messages: mine" on public.messages
  for select to authenticated using ((select auth.uid()) in (sender, recipient));

-- Un message au format de l'app (ChatMessage).
create or replace function public.message_json(m public.messages, me uuid)
returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'friendId', case when m.sender = me then m.recipient else m.sender end,
    'mine', m.sender = me, 'text', m.body, 'outfit', m.outfit, 'at', m.created_at, 'readAt', m.read_at);
$$;

create or replace function public.send_message(friend_id uuid, body text, outfit jsonb default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  txt text := left(coalesce(trim(send_message.body), ''), 1000);
  look jsonb := nullif(send_message.outfit, 'null'::jsonb);
  m public.messages;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.friendships f where f.user_a = least(me, friend_id) and f.user_b = greatest(me, friend_id)) then
    raise exception 'not_friends' using errcode = '42501';
  end if;
  -- Garde-fou contre le spam : 30 messages par minute au plus.
  if (select count(*) from public.messages x where x.sender = me and x.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'too_many' using errcode = '54000';
  end if;
  insert into public.messages (sender, recipient, body, outfit) values (me, friend_id, txt, look) returning * into m;
  return public.message_json(m, me);
end $$;

-- Dernier message et nombre de non-lus de chaque conversation.
create or replace function public.list_conversations()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('friendId', c.friend, 'last', public.message_json(c.last, me), 'unread', c.unread))
    from (
      select distinct on (friend) friend, m as last,
             count(*) filter (where (m).recipient = me and (m).read_at is null) over (partition by friend) as unread
      from (select x, case when x.sender = me then x.recipient else x.sender end as friend
            from public.messages x where me in (x.sender, x.recipient)) t(m, friend)
      order by friend, (m).created_at desc
    ) c), '[]'::jsonb);
end $$;

-- Les 200 derniers messages avec un ami, du plus ancien au plus récent.
create or replace function public.list_messages(friend_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return coalesce((
    select jsonb_agg(public.message_json(x, me) order by x.created_at)
    from (select * from public.messages m
          where (m.sender = me and m.recipient = friend_id) or (m.sender = friend_id and m.recipient = me)
          order by m.created_at desc limit 200) x), '[]'::jsonb);
end $$;

create or replace function public.mark_messages_read(friend_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  update public.messages m set read_at = now() where m.recipient = me and m.sender = friend_id and m.read_at is null;
end $$;

revoke all on function public.message_json(public.messages, uuid), public.send_message(uuid, text, jsonb), public.list_conversations(),
  public.list_messages(uuid), public.mark_messages_read(uuid) from public, anon;
grant execute on function public.send_message(uuid, text, jsonb), public.list_conversations(),
  public.list_messages(uuid), public.mark_messages_read(uuid) to authenticated;
