
export async function onRequestPost() {
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Set-Cookie': 'mm_admin=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'
    }
  });
}
