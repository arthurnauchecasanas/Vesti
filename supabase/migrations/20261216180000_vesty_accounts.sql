-- VESTY : comptes, dressing, tenues, historique de port, série, quota IA et photos.
-- Migration additive : ne supprime ni ne remplace aucune table existante (échoue si un nom est déjà pris).
-- Chaque table est protégée par Row Level Security : un utilisateur ne voit et n'écrit que ses lignes.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  onboarded boolean not null default false,
  name text not null default '' check (length(name) <= 80),
  styles text[] not null default '{}',
  disliked_styles text[] not null default '{}',
  favorite_colors text[] not null default '{}',
  fit text not null default 'regular',
  formality smallint not null default 3 check (formality between 1 and 5),
  accessories text not null default 'equilibre',
  color_boldness text not null default 'equilibre',
  layering boolean not null default false,
  theme_color text, -- null : suit la première couleur préférée ; 'original' : thème beige choisi explicitement
  taste jsonb not null default '{}',
  weather jsonb not null default '{}',
  engine text not null default 'auto' check (engine in ('auto', 'local')),
  generated_count integer not null default 0,
  today_outfit_id text,
  today_date date,
  created_at timestamptz not null default now(),
  -- Heure (appareil) de la dernière modification : sert à savoir quelle copie est la plus récente.
  state_updated_at timestamptz not null default now()
);

create table public.garments (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  id text not null check (length(id) <= 80),
  position integer not null default 0,
  name text not null check (length(name) <= 200),
  category text not null check (category in ('top', 'bottom', 'shoes', 'outerwear', 'accessory')),
  subtype text not null,
  color text not null,
  color_hex text not null,
  material text,
  styles text[] not null default '{}',
  warmth smallint not null check (warmth between 1 and 3),
  formality smallint not null check (formality between 1 and 5),
  brand text,
  photo text, -- "vph:<sha256>" : fichier <user_id>/<sha256> du bucket "photos"
  photo_original text,
  photo_clean boolean,
  photo_v integer,
  wear_count integer not null default 0,
  last_worn_at timestamptz,
  favorite boolean,
  dirty boolean,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Les pièces d'une tenue sont des identifiants du dressing du même utilisateur (validés par l'app).
create table public.outfits (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  id text not null check (length(id) <= 80),
  position integer not null default 0,
  top_id text not null,
  bottom_id text not null,
  shoes_id text not null,
  outerwear_id text,
  accessory_ids text[] not null default '{}',
  title text not null default '',
  explanation text not null default '',
  source text not null check (source in ('claude', 'local')),
  saved boolean,
  feedback text check (feedback in ('like', 'dislike')),
  worn_at timestamptz,
  weather jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Historique de port : conservé même quand la tenue sort des 120 dernières gardées par l'app.
create table public.wears (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  outfit_id text not null,
  worn_at timestamptz not null,
  garment_ids text[] not null,
  primary key (user_id, outfit_id, worn_at)
);

create table public.streaks (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  current_days integer not null default 0 check (current_days >= 0),
  best_days integer not null default 0 check (best_days >= 0),
  last_day date,
  last_at timestamptz,
  freezes smallint not null default 0 check (freezes between 0 and 10),
  frozen_days date[] not null default '{}',
  days date[] not null default '{}',
  reached integer[] not null default '{}',
  flame text not null default 'classique',
  notice jsonb
);

-- Compteur d'appels IA : écrit uniquement par la fonction Edge "ai" (service_role), lisible par son propriétaire.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('recognize', 'outfits')),
  calls integer not null default 0,
  minute timestamptz not null default date_trunc('minute', now()),
  minute_calls integer not null default 0,
  primary key (user_id, day, kind)
);
create index ai_usage_day_idx on public.ai_usage (day);

-- ---------------------------------------------------------------- Accès
alter table public.profiles enable row level security;
alter table public.garments enable row level security;
alter table public.outfits enable row level security;
alter table public.wears enable row level security;
alter table public.streaks enable row level security;
alter table public.ai_usage enable row level security;

revoke all on public.profiles, public.garments, public.outfits, public.wears, public.streaks, public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.garments, public.outfits, public.wears, public.streaks to authenticated;
grant select on public.ai_usage to authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

create policy "profiles: own rows" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "garments: own rows" on public.garments for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "outfits: own rows" on public.outfits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "wears: own rows" on public.wears for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "streaks: own rows" on public.streaks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ai_usage: read own rows" on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- Lecture / écriture de l'état de l'app
-- SECURITY INVOKER : ces fonctions s'exécutent avec les droits de l'utilisateur, RLS comprise.

-- Même format que Date.toISOString() : l'app compare ces dates comme du texte.
create function public.vesty_iso(t timestamptz) returns text
language sql stable security invoker set search_path = '' as $$
  select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

create function public.vesty_texts(j jsonb) returns text[]
language sql immutable security invoker set search_path = '' as $$
  select coalesce(array_agg(x order by n), '{}')
  from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end) with ordinality as e(x, n)
$$;

-- Enregistre tout l'état d'un compte en une transaction : soit tout passe, soit rien ne change.
create function public.save_account(p_state jsonb, p_updated_at timestamptz) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  p jsonb := coalesce(p_state -> 'profile', '{}');
  s jsonb := p_state -> 'streak';
begin
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_state ->> 'version' is distinct from '1' then raise exception 'invalid_state' using errcode = '22023'; end if;
  if length(p_state::text) > 4000000 then raise exception 'too_large' using errcode = '54000'; end if;

  -- Cette ligne sert aussi de verrou : deux appareils du même compte passent l'un après l'autre.
  insert into public.profiles (user_id, onboarded, name, styles, disliked_styles, favorite_colors, fit, formality, accessories,
    color_boldness, layering, theme_color, taste, weather, engine, generated_count, today_outfit_id, today_date, state_updated_at)
  values (uid, coalesce((p_state ->> 'onboarded')::boolean, false), coalesce(p ->> 'name', ''),
    public.vesty_texts(p -> 'styles'), public.vesty_texts(p -> 'dislikedStyles'), public.vesty_texts(p -> 'favoriteColors'),
    coalesce(p ->> 'fit', 'regular'), coalesce((p ->> 'formality')::smallint, 3), coalesce(p ->> 'accessories', 'equilibre'),
    coalesce(p ->> 'colorBoldness', 'equilibre'), coalesce((p ->> 'layering')::boolean, false),
    case when p -> 'themeColor' = 'null'::jsonb then 'original' else p ->> 'themeColor' end,
    coalesce(p_state -> 'taste', '{}'), coalesce(p_state -> 'weather', '{}'), coalesce(p_state ->> 'engine', 'auto'),
    coalesce((p_state ->> 'generatedCount')::integer, 0), p_state ->> 'todayOutfitId', (p_state ->> 'todayDate')::date, p_updated_at)
  on conflict (user_id) do update set
    onboarded = excluded.onboarded, name = excluded.name, styles = excluded.styles, disliked_styles = excluded.disliked_styles,
    favorite_colors = excluded.favorite_colors, fit = excluded.fit, formality = excluded.formality, accessories = excluded.accessories,
    color_boldness = excluded.color_boldness, layering = excluded.layering, theme_color = excluded.theme_color, taste = excluded.taste,
    weather = excluded.weather, engine = excluded.engine, generated_count = excluded.generated_count,
    today_outfit_id = excluded.today_outfit_id, today_date = excluded.today_date, state_updated_at = excluded.state_updated_at;

  delete from public.garments where user_id = uid;
  insert into public.garments (user_id, id, position, name, category, subtype, color, color_hex, material, styles, warmth, formality, brand,
    photo, photo_original, photo_clean, photo_v, wear_count, last_worn_at, favorite, dirty, created_at)
  select distinct on (g ->> 'id') uid, g ->> 'id', n, g ->> 'name', g ->> 'category', g ->> 'subtype', g ->> 'color', g ->> 'colorHex',
    g ->> 'material', public.vesty_texts(g -> 'styles'), (g ->> 'warmth')::smallint, (g ->> 'formality')::smallint, g ->> 'brand',
    g ->> 'photo', g ->> 'photoOriginal', (g ->> 'photoClean')::boolean, (g ->> 'photoV')::integer, coalesce((g ->> 'wearCount')::integer, 0),
    (g ->> 'lastWornAt')::timestamptz, (g ->> 'favorite')::boolean, (g ->> 'dirty')::boolean, coalesce((g ->> 'createdAt')::timestamptz, now())
  from jsonb_array_elements(coalesce(p_state -> 'wardrobe', '[]')) with ordinality as e(g, n)
  order by g ->> 'id', n;

  delete from public.outfits where user_id = uid;
  insert into public.outfits (user_id, id, position, top_id, bottom_id, shoes_id, outerwear_id, accessory_ids, title, explanation, source,
    saved, feedback, worn_at, weather, created_at)
  select distinct on (o ->> 'id') uid, o ->> 'id', n, o #>> '{items,top}', o #>> '{items,bottom}', o #>> '{items,shoes}',
    o #>> '{items,outerwear}', public.vesty_texts(o #> '{items,accessories}'), coalesce(o ->> 'title', ''), coalesce(o ->> 'explanation', ''),
    o ->> 'source', (o ->> 'saved')::boolean, o ->> 'feedback', (o ->> 'wornAt')::timestamptz, o -> 'weather',
    coalesce((o ->> 'createdAt')::timestamptz, now())
  from jsonb_array_elements(coalesce(p_state -> 'outfits', '[]')) with ordinality as e(o, n)
  order by o ->> 'id', n;

  -- « Tout réinitialiser » dans l'app efface aussi l'historique.
  if not coalesce((p_state ->> 'onboarded')::boolean, false) then delete from public.wears where user_id = uid; end if;
  insert into public.wears (user_id, outfit_id, worn_at, garment_ids)
  select uid, id, worn_at, array_remove(array[top_id, bottom_id, shoes_id, outerwear_id], null) || accessory_ids
  from public.outfits where user_id = uid and worn_at is not null
  on conflict do nothing;

  delete from public.streaks where user_id = uid;
  if jsonb_typeof(s) = 'object' then
    insert into public.streaks (user_id, current_days, best_days, last_day, last_at, freezes, frozen_days, days, reached, flame, notice)
    values (uid, coalesce((s ->> 'current')::integer, 0), coalesce((s ->> 'best')::integer, 0), (s ->> 'lastDay')::date,
      (s ->> 'lastAt')::timestamptz, coalesce((s ->> 'freezes')::smallint, 0), public.vesty_texts(s -> 'frozenDays')::date[],
      public.vesty_texts(s -> 'days')::date[], public.vesty_texts(s -> 'reached')::integer[], coalesce(s ->> 'flame', 'classique'), s -> 'notice');
  end if;
end $$;

-- Renvoie { state, updatedAt }, ou { state: null, updatedAt: null } si ce compte n'a encore rien enregistré.
create function public.load_account() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  p public.profiles;
  st jsonb;
begin
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into p from public.profiles where user_id = uid;
  if not found then return jsonb_build_object('state', null, 'updatedAt', null); end if;

  select jsonb_strip_nulls(jsonb_build_object('current', current_days, 'best', best_days, 'lastDay', last_day, 'lastAt', public.vesty_iso(last_at),
    'freezes', freezes, 'frozenDays', to_jsonb(frozen_days), 'days', to_jsonb(days), 'reached', to_jsonb(reached), 'flame', flame, 'notice', notice))
  into st from public.streaks where user_id = uid;

  return jsonb_build_object(
    'updatedAt', public.vesty_iso(p.state_updated_at),
    'state', jsonb_strip_nulls(jsonb_build_object(
        'version', 1, 'onboarded', p.onboarded, 'taste', p.taste, 'weather', p.weather, 'engine', p.engine,
        'generatedCount', p.generated_count, 'todayOutfitId', p.today_outfit_id, 'todayDate', p.today_date, 'streak', st))
      || jsonb_build_object(
        'profile', jsonb_build_object('name', p.name, 'styles', p.styles, 'dislikedStyles', p.disliked_styles, 'favoriteColors', p.favorite_colors,
            'fit', p.fit, 'formality', p.formality, 'accessories', p.accessories, 'colorBoldness', p.color_boldness, 'layering', p.layering)
          || case when p.theme_color is null then '{}'::jsonb
                  when p.theme_color = 'original' then '{"themeColor": null}'::jsonb
                  else jsonb_build_object('themeColor', p.theme_color) end,
        'wardrobe', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'id', id, 'name', name, 'category', category, 'subtype', subtype, 'color', color, 'colorHex', color_hex, 'material', material,
            'styles', styles, 'warmth', warmth, 'formality', formality, 'brand', brand, 'photo', photo, 'photoOriginal', photo_original,
            'photoClean', photo_clean, 'photoV', photo_v, 'wearCount', wear_count, 'lastWornAt', public.vesty_iso(last_worn_at),
            'favorite', favorite, 'dirty', dirty, 'createdAt', public.vesty_iso(created_at))) order by position)
          from public.garments where user_id = uid), '[]'),
        'outfits', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
            'id', id, 'items', jsonb_build_object('top', top_id, 'bottom', bottom_id, 'shoes', shoes_id, 'outerwear', outerwear_id, 'accessories', accessory_ids),
            'title', title, 'explanation', explanation, 'source', source, 'saved', saved, 'feedback', feedback,
            'wornAt', public.vesty_iso(worn_at), 'weather', weather, 'createdAt', public.vesty_iso(created_at))) order by position)
          from public.outfits where user_id = uid), '[]')));
end $$;

-- Compte un appel IA et dit s'il est permis : limites par minute et par jour pour chaque utilisateur, et plafond global du jour.
create function public.consume_ai_quota(p_user uuid, p_kind text, p_per_minute integer, p_per_day integer, p_global_per_day integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  this_minute timestamptz := date_trunc('minute', now());
  u public.ai_usage;
begin
  perform pg_advisory_xact_lock(hashtext('vesty_ai_quota'));
  if (select coalesce(sum(calls), 0) from public.ai_usage where day = today) >= p_global_per_day then return false; end if;
  insert into public.ai_usage (user_id, day, kind) values (p_user, today, p_kind) on conflict do nothing;
  select * into u from public.ai_usage where user_id = p_user and day = today and kind = p_kind;
  if u.calls >= p_per_day or (u.minute = this_minute and u.minute_calls >= p_per_minute) then return false; end if;
  update public.ai_usage set calls = calls + 1, minute = this_minute,
    minute_calls = case when minute = this_minute then minute_calls + 1 else 1 end
  where user_id = p_user and day = today and kind = p_kind;
  return true;
end $$;

-- Aucune fonction n'est appelable sans être connecté ; le quota n'est appelable que par le serveur.
revoke execute on function public.vesty_iso(timestamptz), public.vesty_texts(jsonb), public.save_account(jsonb, timestamptz),
  public.load_account(), public.consume_ai_quota(uuid, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.vesty_iso(timestamptz), public.vesty_texts(jsonb), public.save_account(jsonb, timestamptz),
  public.load_account() to authenticated;
grant execute on function public.consume_ai_quota(uuid, text, integer, integer, integer) to service_role;

-- ---------------------------------------------------------------- Photos : bucket privé, un dossier par utilisateur
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3145728, array['image/jpeg', 'image/png', 'image/webp']);

create policy "photos: read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: add to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: delete from own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
