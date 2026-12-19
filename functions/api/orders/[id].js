
import { isAdmin, json } from '../_auth.js';

const allowed = new Set([
  'Pending',
  'Accepted',
  'Preparing',
  'Ready',
  'Completed',
  'Cancelled'
]);

// Update Order Status
export async function onRequestPatch({ request, env, params }) {
  if (!await isAdmin(request, env)) {
    return json({ error: 'Unauthorized' }, 401);
  }

  if (!env.DB) {
    return json({ error: 'Database is not connected.' }, 503);
  }

  const id = Number(params.id);

  if (!Number.isInteger(id) || id < 1) {
    return json({ error: 'Invalid order ID.' }, 400);
  }

  let data;

  try {
    data = await request.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  if (!allowed.has(data.status)) {
    return json({ error: 'Invalid order status.' }, 400);
  }

  const result = await env.DB.prepare(
    'UPDATE orders SET status=? WHERE id=?'
  ).bind(data.status, id).run();

  if (!result.meta?.changes) {
    return json({ error: 'Order not found.' }, 404);
  }

  return json({ ok: true });
}

// Delete Order
export async function onRequestDelete({ request, env, params }) {
  if (!await isAdmin(request, env)) {
    return json({ error: 'Unauthorized' }, 401);
  }

  if (!env.DB) {
    return json({ error: 'Database is not connected.' }, 503);
  }

  const id = Number(params.id);

  if (!Number.isInteger(id) || id < 1) {
    return json({ error: 'Invalid order ID.' }, 400);
  }

  try {
    const order = await env.DB.prepare(
      'SELECT id FROM orders WHERE id=?'
    ).bind(id).first();

    if (!order) {
      return json({ error: 'Order not found.' }, 404);
    }

    await env.DB.batch([
      env.DB.prepare(
        'DELETE FROM order_items WHERE order_id=?'
      ).bind(id),

      env.DB.prepare(
        'DELETE FROM orders WHERE id=?'
      ).bind(id)
    ]);

    return json({ ok: true, message: 'Order deleted successfully.' });

  } catch (error) {
    return json({ error: 'Could not delete order.' }, 500);
  }
}
