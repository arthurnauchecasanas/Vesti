-- VESTY : identifiant public (façon Snapchat), recherche de personnes, et dressing partagé.
--
-- Identifiant : 3 à 20 caractères, minuscules, chiffres, point et tiret bas, commence par une lettre
-- (ex. jo.nauche). Unique. On trouve quelqu'un en tapant le début de son identifiant ou de son prénom/nom.
--
-- Dressing : chacun choisit qui peut le parcourir : 'private' (personne, rien n'est envoyé au serveur),
-- 'friends' (ses amis) ou 'public' (toute personne qui le trouve dans la recherche).
-- Seule une version légère est partagée : nom, catégorie, type, couleur, matière, marque, favori,
-- miniature. Jamais le nombre de ports, ce qui est au sale ni les looks sauvegardés.
--
-- Dépend de 20261217120000_friends.sql.

-- ── Colonnes ───────────────────────────────────────────────────────────────

alter table public.friend_profiles add column if not exists username text;
alter table public.friend_profiles drop constraint if exists friend_profiles_username_format;
alter table public.friend_profiles add constraint friend_profiles_username_format
  check (username is null or (username ~ '^[a-z][a-z0-9._]{2,19}$' and username !~ '[._]{2}' and username !~ '[._]$'));
create unique index if not exists friend_profiles_username on public.friend_profiles (username);
create index if not exists friend_profiles_username_prefix on public.friend_profiles (username text_pattern_ops);
create index if not exists friend_profiles_name_prefix on public.friend_profiles (lower(display_name) text_pattern_ops);

alter table public.friend_shares add column if not exists wardrobe jsonb;
alter table public.friend_shares add column if not exists wardrobe_visibility text not null default 'private';
alter table public.friend_shares drop constraint if exists friend_shares_wardrobe_visibility;
alter table public.friend_shares add constraint friend_shares_wardrobe_visibility check (wardrobe_visibility in ('private', 'friends', 'public'));
alter table public.friend_shares drop constraint if exists friend_shares_wardrobe_shape;
alter table public.friend_shares add constraint friend_shares_wardrobe_shape
  check (wardrobe is null or (jsonb_typeof(wardrobe) = 'array' and jsonb_array_length(wardrobe) <= 80 and octet_length(wardrobe::text) <= 1500000));
alter table public.friend_shares drop constraint if exists friend_shares_private_hides_wardrobe;
alter table public.friend_shares add constraint friend_shares_private_hides_wardrobe check (wardrobe_visibility <> 'private' or wardrobe is null);

-- ── Fonctions ──────────────────────────────────────────────────────────────

-- Le prénom, le code et maintenant l'identifiant.
drop function if exists public.my_friend_code(text);
create function public.my_friend_code(new_name text default null)
returns table (code text, display_name text, username text)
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
      end;
    end loop;
  elsif new_name is not null then
    update public.friend_profiles p set display_name = name where p.user_id = me;
  end if;
  return query select p.code, p.display_name, p.username from public.friend_profiles p where p.user_id = me;
end $$;

-- Choisir ou changer son identifiant. Renvoie 'ok' | 'taken' | 'invalid'.
create or replace function public.set_username(new_username text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  u text := lower(trim(coalesce(new_username, '')));
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if u !~ '^[a-z][a-z0-9._]{2,19}$' or u ~ '[._]{2}' or u ~ '[._]$' then return 'invalid'; end if;
  if not exists (select 1 from public.friend_profiles p where p.user_id = me) then perform public.my_friend_code(null); end if;
  if exists (select 1 from public.friend_profiles p where p.username = u and p.user_id <> me) then return 'taken'; end if;
  begin
    update public.friend_profiles p set username = u where p.user_id = me;
  exception when unique_violation then return 'taken';
  end;
  return 'ok';
end $$;

-- Lien entre moi et quelqu'un : 'self' | 'friend' | 'sent' | 'received' | 'none'.
create or replace function public.relation_to(me uuid, them uuid)
returns text
language sql stable security definer set search_path = '' as $$
  select case
    when me = them then 'self'
    when exists (select 1 from public.friendships f where f.user_a = least(me, them) and f.user_b = greatest(me, them)) then 'friend'
    when exists (select 1 from public.friend_requests r where r.from_user = me and r.to_user = them) then 'sent'
    when exists (select 1 from public.friend_requests r where r.from_user = them and r.to_user = me) then 'received'
    else 'none' end;
$$;

-- Recherche par début d'identifiant ou de prénom/nom (2 caractères minimum, 15 résultats).
-- Seuls les comptes qui ont choisi un identifiant apparaissent.
create or replace function public.search_people(query text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  q text := lower(regexp_replace(trim(coalesce(query, '')), '^@', ''));
  pat text;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  pat := replace(replace(replace(left(q, 30), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'userId', p.user_id, 'name', p.display_name, 'username', p.username, 'code', p.code,
      'relation', public.relation_to(me, p.user_id),
      'wardrobeVisibility', coalesce(s.wardrobe_visibility, 'private')) order by (p.username like pat) desc, p.username)
    from (select * from public.friend_profiles p
          where p.username is not null
            and (p.username like pat or lower(p.display_name) like pat or lower(p.display_name) like '% ' || pat)
          order by p.username limit 15) p
    left join public.friend_shares s on s.user_id = p.user_id), '[]'::jsonb);
end $$;

-- Le profil d'une personne trouvée : son dressing seulement s'il est public, ou réservé aux amis et qu'on est amis.
create or replace function public.get_profile(person_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  rel text;
  r record;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select p.user_id, p.display_name, p.username, p.code, coalesce(s.wardrobe_visibility, 'private') as vis, s.wardrobe
    into r from public.friend_profiles p left join public.friend_shares s on s.user_id = p.user_id
    where p.user_id = person_id;
  if r.user_id is null then return null; end if;
  rel := public.relation_to(me, person_id);
  -- Sans identifiant, on n'est trouvable que par ses amis.
  if r.username is null and rel <> 'friend' then return null; end if;
  return jsonb_build_object(
    'userId', r.user_id, 'name', r.display_name, 'username', r.username, 'code', r.code, 'relation', rel,
    'wardrobeVisibility', r.vis,
    'wardrobe', case when r.vis = 'public' or (r.vis = 'friends' and rel in ('friend', 'self')) then r.wardrobe else null end);
end $$;

-- Publier sa série, sa tenue du jour et son dressing, chacun selon ses réglages.
drop function if exists public.publish_friend_share(jsonb, jsonb, boolean);
create or replace function public.publish_friend_share(streak jsonb, outfit jsonb, outfit_private boolean,
  wardrobe jsonb default null, wardrobe_visibility text default 'private')
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  priv boolean := coalesce(publish_friend_share.outfit_private, true);
  vis text := case when publish_friend_share.wardrobe_visibility in ('friends', 'public') then publish_friend_share.wardrobe_visibility else 'private' end;
  wr jsonb := case when vis = 'private' then null else nullif(publish_friend_share.wardrobe, 'null'::jsonb) end;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into public.friend_shares as s (user_id, streak, outfit, outfit_private, wardrobe, wardrobe_visibility, updated_at)
  values (me, nullif(publish_friend_share.streak, 'null'::jsonb),
          case when priv then null else nullif(publish_friend_share.outfit, 'null'::jsonb) end, priv, wr, vis, now())
  on conflict (user_id) do update
    set streak = excluded.streak, outfit = excluded.outfit, outfit_private = excluded.outfit_private,
        wardrobe = excluded.wardrobe, wardrobe_visibility = excluded.wardrobe_visibility, updated_at = now();
end $$;

-- L'écran Amis : ajoute l'identifiant de chacun et le dressing des amis qui le montrent.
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
               'id', p.user_id, 'name', p.display_name, 'username', p.username, 'code', p.code, 'since', f.created_at,
               'share', case when s.user_id is null then null else jsonb_build_object(
                 'streak', s.streak, 'outfit', s.outfit, 'outfitPrivate', s.outfit_private,
                 'wardrobe', case when s.wardrobe_visibility in ('friends', 'public') then s.wardrobe else null end,
                 'wardrobeVisibility', s.wardrobe_visibility) end)
             order by f.created_at desc)
      from public.friendships f
      join public.friend_profiles p on p.user_id = case when f.user_a = me then f.user_b else f.user_a end
      left join public.friend_shares s on s.user_id = p.user_id
      where me in (f.user_a, f.user_b)), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'userId', p.user_id, 'name', p.display_name, 'username', p.username, 'code', p.code, 'at', r.created_at) order by r.created_at desc)
      from public.friend_requests r join public.friend_profiles p on p.user_id = r.from_user
      where r.to_user = me), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'userId', p.user_id, 'name', p.display_name, 'username', p.username, 'code', p.code, 'at', r.created_at) order by r.created_at desc)
      from public.friend_requests r join public.friend_profiles p on p.user_id = r.to_user
      where r.from_user = me), '[]'::jsonb)
  );
end $$;

revoke all on function public.my_friend_code(text), public.set_username(text), public.relation_to(uuid, uuid), public.search_people(text),
  public.get_profile(uuid), public.publish_friend_share(jsonb, jsonb, boolean, jsonb, text), public.list_friends() from public, anon;
grant execute on function public.my_friend_code(text), public.set_username(text), public.search_people(text),
  public.get_profile(uuid), public.publish_friend_share(jsonb, jsonb, boolean, jsonb, text), public.list_friends() to authenticated;
