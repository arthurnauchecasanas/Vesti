-- VESTY : dans les messages, on peut envoyer un vêtement de son dressing, mais jamais une photo.
--
-- Un message peut porter un vêtement (colonne garment, même format léger que le dressing partagé)
-- ou un look (colonne outfit). Dans les deux cas, aucune photo : l'app les dessine en illustration.
-- send_message retire les vignettes éventuelles, et des contraintes refusent toute image (clé "photo"
-- ou donnée "data:") écrite autrement.
--
-- Dépend de 20261217130000_messages.sql et 20261217150000_profanity.sql (has_profanity).

-- Les looks déjà envoyés perdent leurs vignettes.
update public.messages m
set outfit = jsonb_set(m.outfit, '{pieces}', coalesce((select jsonb_agg(p - 'photo') from jsonb_array_elements(m.outfit -> 'pieces') p), '[]'::jsonb))
where jsonb_typeof(m.outfit -> 'pieces') = 'array';

alter table public.messages add column if not exists garment jsonb;

alter table public.messages drop constraint if exists messages_garment_shape;
alter table public.messages add constraint messages_garment_shape check (
  garment is null or (
    jsonb_typeof(garment) = 'object'
    and octet_length(garment::text) <= 2000
    and jsonb_typeof(garment -> 'name') = 'string'
    and jsonb_typeof(garment -> 'subtype') = 'string'
    and not public.has_profanity(garment ->> 'name')
  ));

alter table public.messages drop constraint if exists messages_no_photo;
alter table public.messages add constraint messages_no_photo check (
  (outfit is null or (not jsonb_path_exists(outfit, 'strict $.**.photo') and position('data:' in outfit::text) = 0))
  and (garment is null or (not jsonb_path_exists(garment, 'strict $.**.photo') and position('data:' in garment::text) = 0)));

alter table public.messages drop constraint if exists messages_one_attachment;
alter table public.messages add constraint messages_one_attachment check (outfit is null or garment is null);

alter table public.messages drop constraint if exists messages_not_empty;
alter table public.messages add constraint messages_not_empty
  check (char_length(trim(body)) > 0 or outfit is not null or garment is not null);

create or replace function public.message_json(m public.messages, me uuid)
returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'friendId', case when m.sender = me then m.recipient else m.sender end,
    'mine', m.sender = me, 'text', m.body, 'outfit', m.outfit, 'garment', m.garment, 'at', m.created_at, 'readAt', m.read_at);
$$;

-- Nouvelle signature (avec le vêtement) : l'ancienne disparaît pour qu'il n'y ait qu'une façon d'écrire.
drop function if exists public.send_message(uuid, text, jsonb);
create or replace function public.send_message(friend_id uuid, body text, outfit jsonb default null, garment jsonb default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  txt text := left(coalesce(trim(send_message.body), ''), 1000);
  look jsonb := nullif(send_message.outfit, 'null'::jsonb);
  piece jsonb := nullif(send_message.garment, 'null'::jsonb);
  m public.messages;
begin
  if me is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.friendships f where f.user_a = least(me, friend_id) and f.user_b = greatest(me, friend_id)) then
    raise exception 'not_friends' using errcode = '42501';
  end if;
  if (select count(*) from public.messages x where x.sender = me and x.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'too_many' using errcode = '54000';
  end if;
  -- Pas de photo dans les messages : on retire les vignettes du look et du vêtement.
  if jsonb_typeof(look -> 'pieces') = 'array' then
    look := jsonb_set(look, '{pieces}', coalesce((select jsonb_agg(p - 'photo') from jsonb_array_elements(look -> 'pieces') p), '[]'::jsonb));
  end if;
  if jsonb_typeof(piece) = 'object' then piece := piece - 'photo'; end if;
  insert into public.messages (sender, recipient, body, outfit, garment) values (me, friend_id, txt, look, piece) returning * into m;
  return public.message_json(m, me);
end $$;

revoke all on function public.message_json(public.messages, uuid), public.send_message(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.send_message(uuid, text, jsonb, jsonb) to authenticated;
