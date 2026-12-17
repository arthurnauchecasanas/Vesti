-- VESTY : retrait de l'@identifiant et de la recherche de personnes.
--
-- On n'ajoute plus un ami que par son code ou son QR code. Les fonctions de recherche, de profil
-- public et de choix d'identifiant disparaissent, et les identifiants déjà choisis sont effacés.
-- Un dressing ne peut plus être « public » : il est privé ou visible par les amis.
-- La colonne username reste (vide) pour ne pas toucher aux fonctions qui la lisent encore.
--
-- Dépend de 20261217140000_usernames_wardrobes.sql et 20261217150000_profanity.sql.

drop function if exists public.search_people(text);
drop function if exists public.get_profile(uuid);
drop function if exists public.set_username(text);

update public.friend_profiles set username = null where username is not null;

update public.friend_shares set wardrobe_visibility = 'friends' where wardrobe_visibility = 'public';
alter table public.friend_shares drop constraint if exists friend_shares_wardrobe_visibility;
alter table public.friend_shares add constraint friend_shares_wardrobe_visibility check (wardrobe_visibility in ('private', 'friends'));

-- Une ancienne app qui envoie encore 'public' : on le lit comme 'friends'.
create or replace function public.publish_friend_share(streak jsonb, outfit jsonb, outfit_private boolean,
  wardrobe jsonb default null, wardrobe_visibility text default 'private')
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  priv boolean := coalesce(publish_friend_share.outfit_private, true);
  vis text := case when publish_friend_share.wardrobe_visibility in ('friends', 'public') then 'friends' else 'private' end;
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
