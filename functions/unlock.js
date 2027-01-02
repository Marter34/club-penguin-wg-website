// Tells the lockdown screen which lock code Cloudflare has been given.
export function onRequest({ env }) {
  return Response.json({ id: env.UNLOCK_ID || "" }, { headers: { "Cache-Control": "no-store" } });
}
