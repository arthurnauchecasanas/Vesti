/**
 * Writes supabase/migrations/20261217150000_profanity.sql from src/lib/profanity.ts, so the server
 * blocks exactly the same words as the app.  Run: npm run profanity:sql
 */
import { writeFileSync } from 'node:fs';
import { NORMALIZED } from '../src/lib/profanity';

// Accented letters and their plain form, for Postgres translate().
const ACCENTED = 'àáâãäåāăąçćĉčďèéêëēĕėęěìíîïĩīįłñńňòóôõöøōőùúûüũūůűųýÿźżžśšşţťđ';
const PLAIN = [...ACCENTED].map((c) => ({ 'ł': 'l', 'ø': 'o', 'đ': 'd' } as Record<string, string>)[c] ?? c.normalize('NFD')[0]).join('');
const arr = (a: string[]) => `array[${a.map((w) => `'${w.replace(/'/g, "''")}'`).join(', ')}]::text[]`;
const sql = `-- VESTY : filtre de gros mots côté serveur (identifiants, prénoms, messages).
-- GÉNÉRÉ par scripts/profanity-sql.ts depuis src/lib/profanity.ts : ne pas modifier à la main.
-- Même logique que l'app : minuscules, sans accents, chiffres et symboles décodés (sh1t, @ss),
-- lettres étirées (fuuuck), lettres séparées (f.u.c.k), jokers (f*ck), expressions et autres alphabets.
--
-- Dépend de 20261217120000_friends.sql, 20261217130000_messages.sql et 20261217140000_usernames_wardrobes.sql.

create or replace function public.has_profanity(input text)
returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  words constant text[] := ${arr(NORMALIZED.words)};
  roots constant text[] := ${arr(NORMALIZED.roots)};
  phrases constant text[] := ${arr(NORMALIZED.phrases)};
  safe constant text[] := ${arr(NORMALIZED.safe)};
  scripts constant text[] := ${arr(NORMALIZED.scripts)};
  low text;
  n text;
  raw text[];
  toks text[] := '{}';
  run text := '';
  t text;
  f text;
  one text;
  two text;
  pat text;
  spaced text;
begin
  if input is null or btrim(input) = '' then return false; end if;
  low := lower(input);
  if exists (select 1 from unnest(scripts) s where strpos(low, s) > 0) then return true; end if;
  n := replace(replace(replace(low, 'œ', 'oe'), 'æ', 'ae'), 'ß', 'ss');
  n := translate(n, '${ACCENTED}', '${PLAIN}');
  n := translate(n, '0123456789@$€!|£¥+µ¢(', 'oizeasgtbgaseiilytucc');
  n := regexp_replace(n, 'pique[[:space:]-]*niqu', 'piquenik', 'g');

  raw := regexp_split_to_array(n, '[^a-z*#]+');
  foreach t in array raw loop
    if t = '' then continue; end if;
    if char_length(replace(replace(t, '*', ''), '#', '')) <= 1 and char_length(t) <= 2 then run := run || t; continue; end if;
    if run <> '' then toks := toks || run; end if;
    run := '';
    toks := toks || t;
  end loop;
  if run <> '' then toks := toks || run; end if;

  foreach t in array toks loop
    if t ~ '[*#]' then
      continue when char_length(regexp_replace(t, '[*#]', '', 'g')) < 1;
      pat := '^' || regexp_replace(t, '[*#]+', '[a-z]{1,3}', 'g') || '$';
      if exists (select 1 from unnest(words) w where char_length(w) >= 3 and w ~ pat) then return true; end if;
      if char_length(regexp_replace(t, '[*#]', '', 'g')) >= 2 then
        pat := regexp_replace(t, '[*#]+', '[a-z]{1,3}', 'g');
        if exists (select 1 from unnest(roots) r where char_length(r) >= 4 and r ~ pat) then return true; end if;
      end if;
      continue;
    end if;
    continue when t = any(safe);
    foreach f in array array[t, regexp_replace(t, '(s|x|z)$', ''), regexp_replace(t, 'es$', ''),
                             regexp_replace(t, '(.)\\1{2,}', '\\1', 'g'), regexp_replace(t, '(.)\\1{2,}', '\\1\\1', 'g')] loop
      if f <> '' and not (f = any(safe)) and f = any(words) then return true; end if;
    end loop;
    one := regexp_replace(t, '(.)\\1{2,}', '\\1', 'g');
    two := regexp_replace(t, '(.)\\1{2,}', '\\1\\1', 'g');
    if exists (select 1 from unnest(roots) r where strpos(t, r) > 0 or strpos(one, r) > 0 or strpos(two, r) > 0) then return true; end if;
  end loop;

  spaced := ' ' || btrim(regexp_replace(n, '[^a-z]+', ' ', 'g')) || ' ';
  if exists (select 1 from unnest(phrases) p where strpos(spaced, ' ' || p) > 0) then return true; end if;
  return false;
end $$;

grant execute on function public.has_profanity(text) to authenticated;

-- Identifiants : un gros mot rend l'identifiant invalide.
alter table public.friend_profiles drop constraint if exists friend_profiles_username_clean;
alter table public.friend_profiles add constraint friend_profiles_username_clean check (username is null or not public.has_profanity(username)) not valid;
-- Prénoms affichés aux amis.
alter table public.friend_profiles drop constraint if exists friend_profiles_name_clean;
alter table public.friend_profiles add constraint friend_profiles_name_clean check (not public.has_profanity(display_name)) not valid;
-- Messages.
alter table public.messages drop constraint if exists messages_body_clean;
alter table public.messages add constraint messages_body_clean check (not public.has_profanity(body)) not valid;

-- set_username : 'invalid' si gros mot (au lieu d'une erreur de contrainte).
create or replace function public.set_username(new_username text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  u text := lower(trim(coalesce(new_username, '')));
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if u !~ '^[a-z][a-z0-9._]{2,19}$' or u ~ '[._]{2}' or u ~ '[._]$' or public.has_profanity(u) then return 'invalid'; end if;
  if not exists (select 1 from public.friend_profiles p where p.user_id = me) then perform public.my_friend_code(null); end if;
  if exists (select 1 from public.friend_profiles p where p.username = u and p.user_id <> me) then return 'taken'; end if;
  begin
    update public.friend_profiles p set username = u where p.user_id = me;
  exception when unique_violation then return 'taken';
  end;
  return 'ok';
end $$;
`;
writeFileSync(new URL('../supabase/migrations/20261217150000_profanity.sql', import.meta.url), sql);
console.log('supabase/migrations/20261217150000_profanity.sql written');
