// @ts-nocheck
// Fichier généré par "npm run build:functions" depuis supabase/src/delete-account.ts : ne pas modifier à la main.

// supabase/src/http.ts
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
var env = (k) => Deno.env.get(k);
function serverKey() {
  try {
    const k = JSON.parse(env("SUPABASE_SECRET_KEYS") ?? "{}").default;
    if (k) return k;
  } catch {
  }
  return env("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
var HttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
  status;
};
function serveForUsers(handler) {
  Deno.serve(async (req) => {
    const cors = {
      // Safe with any origin: access relies on the bearer token only, never on cookies.
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": req.headers.get("access-control-request-headers") ?? "authorization, apikey, content-type, x-client-info"
    };
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
    try {
      const token = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) return json(401, { error: "unauthorized" });
      const admin = createClient(env("SUPABASE_URL"), serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return json(401, { error: "unauthorized" });
      return json(200, await handler(req, data.user, admin));
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message });
      console.error(e);
      return json(500, { error: "server_error" });
    }
  });
}

// supabase/src/delete-account.ts
serveForUsers(async (_req, user, admin) => {
  const photos = admin.storage.from("photos");
  for (; ; ) {
    const { data, error: error2 } = await photos.list(user.id, { limit: 100 });
    if (error2) throw new HttpError(500, "photos_unavailable");
    if (!data.length) break;
    const { data: removed, error: failed } = await photos.remove(data.map((f) => `${user.id}/${f.name}`));
    if (failed || !removed?.length) throw new HttpError(500, "photos_not_deleted");
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw new HttpError(500, "user_not_deleted");
  return { ok: true };
});
