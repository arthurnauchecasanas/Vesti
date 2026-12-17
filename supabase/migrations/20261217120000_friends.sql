-- VESTY : amis (code d'ami + QR code), séries comparées et tenues du jour partagées.
--
-- Chaque compte a un code d'ami court et unique (8 caractères sans 0/O/1/I/L), encodé dans le QR code
-- sous forme de lien d'invitation (https://<site>/#ami=CODE). On ajoute un ami en scannant ce QR
-- ou en tapant son code : cela envoie une demande, que l'autre accepte ou refuse.
--
-- Chacun publie pour ses amis sa série (jours, record, patch) et sa tenue du jour, sauf s'il la garde privée :
-- dans ce cas la tenue n'est même pas envoyée au serveur, les amis voient seulement un cadenas.
--
-- Sécurité : les tables ne sont lisibles que pour ses propres lignes, et aucune écriture directe
-- n'est permise. Tout passe par les fonctions ci-dessous (security definer), qui vérifient auth.uid().
-- On ne peut donc ni énumérer les codes, ni voir les amis des autres, ni forger une amitié.
--
-- Ne dépend que de auth.users : s'applique avant ou après les autres migrations VESTY.

-- ── Tables ─────────────────────────────────────────────────────────────────

create table if not exists public.friend_profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  code         text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'),
  display_name text not null default '' check (char_length(display_name) <= 30),
  created_at   timestamptz not null default now()
);

create table if not exists public.friend_requests (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references auth.users (id) on delete cascade,
  to_user    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint friend_requests_not_self check (from_user <> to_user),
  constraint friend_requests_once unique (from_user, to_user)
);
create index if not exists friend_requests_to_user on public.friend_requests (to_user);

-- Une amitié est symétrique : une seule ligne par paire, user_a < user_b.
create table if not exists public.friendships (
  user_a     uuid not null references auth.users (id) on delete cascade,
  user_b     uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint friendships_ordered check (user_a < user_b)
);
create index if not exists friendships_user_b on public.friendships (user_b);

-- Ce que chacun montre à ses amis. streak = null : série non partagée. outfit = null : pas de tenue aujourd'hui, ou privée.
create table if not exists public.friend_shares (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  streak         jsonb check (streak is null or (jsonb_typeof(streak) = 'object' and octet_length(streak::text) <= 2000)),
  outfit         jsonb check (outfit is null or (jsonb_typeof(outfit) = 'object' and octet_length(outfit::text) <= 120000)),
  outfit_private boolean not null default true,
  updated_at     timestamptz not null default now(),
  constraint friend_shares_private_hides_outfit check (not outfit_private or outfit is null)
);

-- ── Règles d'accès (RLS) ───────────────────────────────────────────────────

alter table public.friend_profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships     enable row level security;
alter table public.friend_shares   enable row level security;

revoke all on public.friend_profiles, public.friend_requests, public.friendships, public.friend_shares from anon, authenticated;
grant select on public.friend_profiles, public.friend_requests, public.friendships, public.friend_shares to authenticated;

drop policy if exists "friend_profiles: own row" on public.friend_profiles;
create policy "friend_profiles: own row" on public.friend_profiles
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "friend_requests: sent or received" on public.friend_requests;
create policy "friend_requests: sent or received" on public.friend_requests
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));

drop policy if exists "friendships: mine" on public.friendships;
create policy "friendships: mine" on public.friendships
  for select to authenticated using ((select auth.uid()) in (user_a, user_b));

-- Ma ligne, et celles de mes amis (jamais celles des inconnus).
drop policy if exists "friend_shares: mine and my friends" on public.friend_shares;
create policy "friend_shares: mine and my friends" on public.friend_shares
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.friendships f
               where f.user_a = least((select auth.uid()), friend_shares.user_id)
                 and f.user_b = greatest((select auth.uid()), friend_shares.user_id)));

-- ── Fonctions (appelées par l'app via /rest/v1/rpc/...) ───────────────────

-- Mon code d'ami (créé au premier appel) ; met aussi à jour le prénom affiché aux amis.
create or replace function public.my_friend_code(new_name text default null)
returns table (code text, display_name text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  candidate text;
  name text := left(coalesce(trim(new_name), ''), 30);
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.friend_profiles p where p.user_id = me) then
    loop
      candidate := '';
      for i in 1..8 loop
        candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      end loop;
      begin
        insert into public.friend_profiles (user_id, code, display_name) values (me, candidate, name);
        exit;
      exception when unique_violation then
        if exists (select 1 from public.friend_profiles p where p.user_id = me) then exit; end if;
        -- sinon le code était déjà pris : on en tire un autre
      end;
    end loop;
  elsif new_name is not null then
    update public.friend_profiles p set display_name = name where p.user_id = me;
  end if;
  return query select p.code, p.display_name from public.friend_profiles p where p.user_id = me;
end $$;

-- Envoie une demande au propriétaire du code. Si cette personne m'avait déjà envoyé une demande,
-- l'amitié est créée tout de suite.
-- Renvoie : 'sent' | 'accepted' | 'already_sent' | 'already_friends' | 'self' | 'not_found' | 'too_many'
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

-- Accepter ou refuser une demande reçue.
create or replace function public.respond_friend_request(request_id uuid, accept boolean)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  sender uuid;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from public.friend_requests r where r.id = request_id and r.to_user = me returning r.from_user into sender;
  if sender is null then return false; end if;
  if accept then
    insert into public.friendships (user_a, user_b) values (least(me, sender), greatest(me, sender)) on conflict do nothing;
  end if;
  return true;
end $$;

-- Annuler une demande que j'ai envoyée.
create or replace function public.cancel_friend_request(request_id uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from public.friend_requests r where r.id = request_id and r.from_user = me;
  return found;
end $$;

-- Retirer un ami (des deux côtés).
create or replace function public.remove_friend(friend_id uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from public.friendships f where f.user_a = least(me, friend_id) and f.user_b = greatest(me, friend_id);
  return found;
end $$;

-- Publie ma série et ma tenue du jour pour mes amis. Une tenue privée n'est pas enregistrée.
create or replace function public.publish_friend_share(streak jsonb, outfit jsonb, outfit_private boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  priv boolean := coalesce(publish_friend_share.outfit_private, true);
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into public.friend_shares as s (user_id, streak, outfit, outfit_private, updated_at)
  values (me, nullif(publish_friend_share.streak, 'null'::jsonb),
          case when priv then null else nullif(publish_friend_share.outfit, 'null'::jsonb) end, priv, now())
  on conflict (user_id) do update
    set streak = excluded.streak, outfit = excluded.outfit, outfit_private = excluded.outfit_private, updated_at = now();
end $$;

-- Tout l'écran Amis en un appel : mes amis, les demandes reçues et envoyées (prénom + code seulement).
create or replace function public.list_friends()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.user_id, 'name', p.display_name, 'code', p.code, 'since', f.created_at,
               'share', case when s.user_id is null then null else jsonb_build_object(
                 'streak', s.streak, 'outfit', s.outfit, 'outfitPrivate', s.outfit_private) end)
             order by f.created_at desc)
      from public.friendships f
      join public.friend_profiles p on p.user_id = case when f.user_a = me then f.user_b else f.user_a end
      left join public.friend_shares s on s.user_id = p.user_id
      where me in (f.user_a, f.user_b)), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'userId', p.user_id, 'name', p.display_name, 'code', p.code, 'at', r.created_at) order by r.created_at desc)
      from public.friend_requests r join public.friend_profiles p on p.user_id = r.from_user
      where r.to_user = me), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'userId', p.user_id, 'name', p.display_name, 'code', p.code, 'at', r.created_at) order by r.created_at desc)
      from public.friend_requests r join public.friend_profiles p on p.user_id = r.to_user
      where r.from_user = me), '[]'::jsonb)
  );
end $$;

revoke all on function public.my_friend_code(text), public.send_friend_request(text), public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid), public.remove_friend(uuid), public.publish_friend_share(jsonb, jsonb, boolean),
  public.list_friends() from public, anon;
grant execute on function public.my_friend_code(text), public.send_friend_request(text), public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid), public.remove_friend(uuid), public.publish_friend_share(jsonb, jsonb, boolean),
  public.list_friends() to authenticated;
