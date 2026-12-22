
import { signedToken, json } from './_auth.js';

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return json({ error: 'Admin secrets are not configured.' }, 503);
  }

  let d;
  try {
    d = await request.json();
  } catch {
    return json({ error: 'Invalid request' }, 400);
  }

  if (
    d.username !== env.ADMIN_USERNAME ||
    d.password !== env.ADMIN_PASSWORD
  ) {
    return json({ error: 'Incorrect username or password.' }, 401);
  }

  const exp = 'never';
  const sig = await signedToken(env.SESSION_SECRET, exp);

  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Set-Cookie': `mm_admin=${exp}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/`
    }
  });
}
