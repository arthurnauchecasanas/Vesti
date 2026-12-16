/** Edge Function "delete-account": removes the caller's photos, then the user. The database rows follow (on delete cascade). */
import { HttpError, serveForUsers } from './http';

serveForUsers(async (_req, user, admin) => {
  const photos = admin.storage.from('photos');
  for (;;) {
    const { data, error } = await photos.list(user.id, { limit: 100 });
    if (error) throw new HttpError(500, 'photos_unavailable');
    if (!data.length) break;
    const { data: removed, error: failed } = await photos.remove(data.map((f) => `${user.id}/${f.name}`));
    if (failed || !removed?.length) throw new HttpError(500, 'photos_not_deleted');
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw new HttpError(500, 'user_not_deleted');
  return { ok: true };
});
