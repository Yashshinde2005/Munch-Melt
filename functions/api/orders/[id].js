import {isAdmin,json} from '../_auth.js';
const allowed = new Set(['Pending','Accepted','Preparing','Ready','Completed','Cancelled']);
export async function onRequestPatch({request,env,params}) {
  if (!await isAdmin(request,env)) return json({error:'Unauthorized'},401);
  if (!env.DB) return json({error:'Database is not connected.'},503);
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return json({error:'Invalid order ID.'},400);
  let data;
  try { data = await request.json(); } catch { return json({error:'Invalid request.'},400); }
  if (!allowed.has(data.status)) return json({error:'Invalid order status.'},400);
  const result = await env.DB.prepare('UPDATE orders SET status=? WHERE id=?').bind(data.status,id).run();
  if (!result.meta?.changes) return json({error:'Order not found.'},404);
  return json({ok:true});
}
