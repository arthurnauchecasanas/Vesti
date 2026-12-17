-- VESTY : filtre de gros mots côté serveur (identifiants, prénoms, messages).
-- GÉNÉRÉ par scripts/profanity-sql.ts depuis src/lib/profanity.ts : ne pas modifier à la main.
-- Même logique que l'app : minuscules, sans accents, chiffres et symboles décodés (sh1t, @ss),
-- lettres étirées (fuuuck), lettres séparées (f.u.c.k), jokers (f*ck), expressions et autres alphabets.
--
-- Dépend de 20261217120000_friends.sql, 20261217130000_messages.sql et 20261217140000_usernames_wardrobes.sql.

create or replace function public.has_profanity(input text)
returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  words constant text[] := array['con', 'cons', 'conne', 'connes', 'connard', 'connasse', 'conasse', 'salope', 'salaud', 'pute', 'putes', 'putain', 'petasse', 'pouffiasse', 'poufiasse', 'encule', 'enculer', 'enfoire', 'batard', 'merde', 'merdeux', 'merdique', 'chier', 'bite', 'couille', 'couilles', 'couillon', 'nique', 'niquer', 'niker', 'pede', 'pd', 'tapette', 'gouine', 'bougnoule', 'negre', 'youpin', 'bordel', 'branleur', 'branler', 'foutre', 'tamere', 'tarace', 'zebi', 'zob', 'teub', 'schneck', 'bouffon', 'abruti', 'debile', 'cretin', 'fdp', 'fdpp', 'ntm', 'nntm', 'ntmm', 'nktm', 'nqtm', 'ntkm', 'tg', 'tgl', 'ftg', 'ftgl', 'fmtg', 'frmtg', 'frtg', 'fermtg', 'vtf', 'vtff', 'ptn', 'ptin', 'pttn', 'ptain', 'tpd', 'nsm', 'jtnk', 'slp', 'slpe', 'salop', 'tana', 'tanas', 'tchoin', 'tchoins', 'tepu', 'tainpu', 'deumer', 'mrd', 'mrde', 'chienne', 'grognasse', 'garce', 'suceur', 'suceuse', 'zgeg', 'zguegue', 'chibre', 'nichon', 'nichons', 'foufoune', 'boloss', 'bolosse', 'batar', 'btrd', 'ncule', 'enc', 'encl', 'filszp', 'fdpute', 'fuck', 'fucker', 'fucking', 'shit', 'ass', 'arse', 'asshole', 'bitch', 'bastard', 'cunt', 'dick', 'dicks', 'cock', 'cocks', 'pussy', 'whore', 'slut', 'fag', 'faggot', 'nigger', 'nigga', 'wanker', 'twat', 'prick', 'crap', 'piss', 'pissed', 'bollocks', 'dumbass', 'jackass', 'tits', 'boobs', 'porn', 'dildo', 'jerkoff', 'cum', 'blowjob', 'hoe', 'skank', 'wtf', 'stfu', 'gtfo', 'fck', 'fk', 'fuk', 'fuq', 'phuck', 'mf', 'mofo', 'mfer', 'btch', 'biatch', 'bish', 'azz', 'kys', 'smd', 'puta', 'puto', 'mierda', 'joder', 'cabron', 'pendejo', 'gilipollas', 'verga', 'chingar', 'chinga', 'chingada', 'culero', 'maricon', 'marica', 'pinche', 'culo', 'cojones', 'polla', 'zorra', 'hostia', 'hdp', 'ctm', 'ptm', 'csm', 'vrg', 'cazzo', 'vaffanculo', 'fanculo', 'stronzo', 'merda', 'puttana', 'troia', 'minchia', 'coglione', 'bastardo', 'frocio', 'vaff', 'figa', 'mannaggia', 'scheisse', 'scheiss', 'arschloch', 'arsch', 'fick', 'ficken', 'wichser', 'hurensohn', 'hure', 'fotze', 'schlampe', 'missgeburt', 'spast', 'schwuchtel', 'verpiss', 'porra', 'caralho', 'foda', 'foder', 'fodase', 'buceta', 'viado', 'cuzao', 'arrombado', 'vtnc', 'pqp', 'vsf', 'tnc', 'krl', 'crl', 'kut', 'klootzak', 'godverdomme', 'tering', 'lul', 'hoer', 'kanker', 'zeb', 'nikmok', 'nikomok', 'kahba', 'qahba', 'sharmouta', 'charmouta', 'sharmuta', 'ayre', 'kos', 'kuss', 'tabon', 'manyak', 'amk', 'aq', 'orospu', 'siktir', 'sik', 'yarrak', 'yarak', 'pezevenk', 'ibne', 'blyat', 'blyad', 'suka', 'pizdec', 'pizda', 'pizdets', 'khuy', 'yebat', 'mudak', 'pidor', 'gandon', 'kurwa', 'chuj', 'jebac', 'spierdalaj', 'skurwysyn', 'muie', 'futu', 'malaka', 'malakas', 'gamoto', 'chutiya', 'madarchod', 'bhenchod', 'behenchod', 'gandu', 'bsdk', 'tmd', 'caonima', 'kuso']::text[];
  roots constant text[] := array['fuck', 'phuck', 'shit', 'bitch', 'bastard', 'asshole', 'wanker', 'bollock', 'faggot', 'nigg', 'whore', 'motherf', 'dickhead', 'cocksuck', 'blowjob', 'connard', 'encul', 'enfoir', 'putain', 'pouffias', 'poufias', 'merde', 'couill', 'branleu', 'salaud', 'cazzo', 'vaffancul', 'stronz', 'coglion', 'minchia', 'scheis', 'arschloch', 'wichser', 'hurensohn', 'fotze', 'schlampe', 'caralh', 'buceta', 'arrombad', 'klootzak', 'godverdom', 'pierdol', 'kurw', 'skurwy', 'chutiya', 'madarchod', 'bhenchod', 'behenchod', 'orospu', 'siktir', 'yarrak', 'blyat', 'blyad', 'pizd', 'sharmout', 'charmout', 'kahba', 'qahba', 'gilipoll', 'pendej', 'cabron', 'chingad', 'maricon', 'nikmok', 'nikomok', 'porn', 'fdpute', 'tchoin', 'suceus', 'enculeu']::text[];
  phrases constant text[] := array['ta gueule', 'ta geule', 'ta gl', 'ferme ta', 'frm ta', 'ta mere', 'ta mer', 'ta race', 'nique ta', 'nik ta', 'nk ta', 'sale pute', 'sale chienne', 'niquer ta', 'va te faire', 'suce ma', 'suce moi', 'fils de p', 'son of a b', 'hijo de p', 'kill yourself', 'go die', 'suck my', 'mange tes morts', 'vete a la', 'va fan', 'leck mich', 'cao ni', 'nique sa', 'fils de chien']::text[];
  safe constant text[] := array['bitte', 'class', 'classe', 'pass', 'passe', 'basse', 'masse', 'tasse', 'casse', 'cassis', 'assis', 'assise', 'chasse', 'grasse', 'lasse', 'nasse', 'shiitake', 'shitake', 'scunthorpe', 'cocktail', 'cockpit', 'peacock', 'dickens', 'niggle', 'niggling', 'cone', 'cones', 'conne', 'cumin', 'cumul', 'pique', 'technique', 'unique', 'panique', 'tunique', 'boutique', 'pratique', 'musique', 'basket', 'kosher', 'koss', 'pulas', 'figaro', 'salopette', 'habite', 'kanken', 'sika', 'fukushima', 'aqua', 'mfa', 'pos', 'af', 'wald', 'huy', 'randi', 'amina', 'negro', 'chatte', 'cono', 'nika', 'nikon', 'nike']::text[];
  scripts constant text[] := array['бля', 'пизд', 'хуй', 'хуё', 'хуе', 'ебан', 'ебат', 'ёбан', 'мудак', 'пидор', 'сука', 'гандон', 'شرموط', 'قحب', 'منيوك', 'كسمك', 'كس امك', 'عرص', 'زبي', '傻逼', '操你', '他妈', '肏', '屌', '婊子', '王八蛋', 'くそ', 'クソ', 'ちんこ', 'まんこ', 'कुत्त', 'चूतिय', 'मादरचोद', 'भेनचोद', 'गांडू', 'रंडी']::text[];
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
  n := translate(n, 'àáâãäåāăąçćĉčďèéêëēĕėęěìíîïĩīįłñńňòóôõöøōőùúûüũūůűųýÿźżžśšşţťđ', 'aaaaaaaaaccccdeeeeeeeeeiiiiiiilnnnoooooooouuuuuuuuuyyzzzsssttd');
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
                             regexp_replace(t, '(.)\1{2,}', '\1', 'g'), regexp_replace(t, '(.)\1{2,}', '\1\1', 'g')] loop
      if f <> '' and not (f = any(safe)) and f = any(words) then return true; end if;
    end loop;
    one := regexp_replace(t, '(.)\1{2,}', '\1', 'g');
    two := regexp_replace(t, '(.)\1{2,}', '\1\1', 'g');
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
