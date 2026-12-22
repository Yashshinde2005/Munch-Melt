
export async function signedToken(secret, value) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(value)
  );

  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export async function isAdmin(request, env) {
  const c = request.headers.get('Cookie') || '';
  const m = c.match(/(?:^|; )mm_admin=([^;]+)/);

  if (!m || !env.SESSION_SECRET) return false;

  try {
    const [v, s] = decodeURIComponent(m[1]).split('.');
    if (v !== 'never' || !s) return false;

    return await signedToken(env.SESSION_SECRET, v) === s;
  } catch {
    return false;
  }
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
