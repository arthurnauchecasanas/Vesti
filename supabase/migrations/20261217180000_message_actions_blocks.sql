-- VESTY : modifier, supprimer pour tous, et bloquer quelqu'un.
--
-- Messages : on ne peut modifier ou supprimer que ses propres messages. Un message supprimé reste
-- dans la conversation sous la forme « Message supprimé » (texte, look et vêtement effacés pour de bon).
-- Un message modifié garde la date de modification. Le filtre de gros mots (messages_body_clean)
-- s'applique aussi au texte modifié.
--
-- Blocage : bloquer quelqu'un le retire de mes amis, efface les demandes d'ami entre nous, et ni lui
-- ni moi ne pouvons plus nous envoyer de demande (il reçoit « Aucun compte avec ce code », pour ne
-- pas savoir qu'il est bloqué). Sans amitié, plus aucun message ne passe (send_message le vérifie).
--
-- Dépend de 20261217120000_friends.sql, 20261217150000_profanity.sql et 20261217160000_chat_garments.sql.

alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists deleted_at timestamptz;

alter table public.messages drop constraint if exists messages_not_empty;
alter table public.messages add constraint messages_not_empty
  check (deleted_at is not null or char_length(trim(body)) > 0 or outfit is not null or garment is not null);

create or replace function public.message_json(m public.messages, me uuid)
returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'friendId', case when m.sender = me then m.recipient else m.sender end,
    'mine', m.sender = me, 'text', m.body, 'outfit', m.outfit, 'garment', m.garment, 'at', m.created_at, 'readAt', m.read_at,
    'editedAt', m.edited_at, 'deletedAt', m.deleted_at);
$$;

-- Modifier le texte d'un de mes messages. Renvoie le message, ou une erreur 'profanity' / 'not_found'.
create or replace function public.edit_message(message_id uuid, body text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  txt text := left(coalesce(trim(edit_message.body), ''), 1000);
  m public.messages;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.has_profanity(txt) then raise exception 'profanity' using errcode = '22023'; end if;
  update public.messages x set body = txt, edited_at = now()
    where x.id = message_id and x.sender = me and x.deleted_at is null
      and (char_length(txt) > 0 or x.outfit is not null or x.garment is not null)
    returning * into m;
  if m.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return public.message_json(m, me);
end $$;

-- Supprimer un de mes messages pour tout le monde : son contenu est effacé, il reste « Message supprimé ».
create or replace function public.delete_message(message_id uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  update public.messages x set body = '', outfit = null, garment = null, deleted_at = now()
    where x.id = message_id and x.sender = me and x.deleted_at is null;
  return found;
end $$;

create table if not exists public.blocks (
  blocker    uuid not null references auth.users (id) on delete cascade,
  blocked    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint blocks_not_self check (blocker <> blocked)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks k where (k.blocker = a and k.blocked = b) or (k.blocker = b and k.blocked = a));
$$;

create or replace function public.block_user(person_id uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if person_id is null or person_id = me then return false; end if;
  insert into public.blocks (blocker, blocked) values (me, person_id) on conflict do nothing;
  delete from public.friendships f where f.user_a = least(me, person_id) and f.user_b = greatest(me, person_id);
  delete from public.friend_requests r where (r.from_user = me and r.to_user = person_id) or (r.from_user = person_id and r.to_user = me);
  return true;
end $$;

create or replace function public.unblock_user(person_id uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from public.blocks k where k.blocker = me and k.blocked = person_id;
  return found;
end $$;

-- Les personnes que j'ai bloquées (pour pouvoir les débloquer depuis Paramètres > Confidentialité).
create or replace function public.list_blocked()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', k.blocked, 'name', coalesce(p.display_name, ''), 'code', coalesce(p.code, ''), 'at', k.created_at) order by k.created_at desc)
    from public.blocks k left join public.friend_profiles p on p.user_id = k.blocked
    where k.blocker = me), '[]'::jsonb);
end $$;

-- Même fonction qu'avant, avec le blocage : une personne bloquée (dans un sens ou l'autre) est « introuvable ».
create or replace function public.send_friend_request(friend_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
  wanted text := upper(regexp_replace(coalesce(friend_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select p.user_id into them from public.friend_profiles p where p.code = wanted;
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  if public.is_blocked_between(me, them) then return 'not_found'; end if;
  if exists (select 1 from public.friendships f where f.user_a = least(me, them) and f.user_b = greatest(me, them)) then
    return 'already_friends';
  end if;
  if exists (select 1 from public.friend_requests r where r.from_user = them and r.to_user = me) then
    delete from public.friend_requests r where r.from_user = them and r.to_user = me;
    insert into public.friendships (user_a, user_b) values (least(me, them), greatest(me, them)) on conflict do nothing;
    return 'accepted';
  end if;
  if exists (select 1 from public.friend_requests r where r.from_user = me and r.to_user = them) then
    return 'already_sent';
  end if;
  if (select count(*) from public.friend_requests r where r.from_user = me) >= 50 then return 'too_many'; end if;
  insert into public.friend_requests (from_user, to_user) values (me, them);
  return 'sent';
end $$;

revoke all on function public.edit_message(uuid, text), public.delete_message(uuid), public.is_blocked_between(uuid, uuid),
  public.block_user(uuid), public.unblock_user(uuid), public.list_blocked() from public, anon;
grant execute on function public.edit_message(uuid, text), public.delete_message(uuid),
  public.block_user(uuid), public.unblock_user(uuid), public.list_blocked() to authenticated;
