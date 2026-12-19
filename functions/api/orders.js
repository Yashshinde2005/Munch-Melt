import {isAdmin,json} from './_auth.js';
const clean = value => String(value ?? '').trim();

export async function onRequestPost({request,env}) {
  if (!env.DB) return json({error:'Database is not connected. Check the DB binding.'},503);
  let data;
  try { data = await request.json(); } catch { return json({error:'Invalid order data.'},400); }
  const type = data.orderType;
  if (!['dinein','parcel'].includes(type)) return json({error:'Please choose Dine-In or Parcel before placing the order.'},400);
  const table = type === 'dinein' ? Number(data.tableNo) : null;
  if (type === 'dinein' && (!Number.isInteger(table) || table < 1 || table > 4)) return json({error:'Please select a valid table number.'},400);
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 40) return json({error:'Your cart is empty or too large.'},400);
  try {
    let total = 0;
    const lines = [];
    for (const entry of data.items) {
      const qty = Number(entry.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) return json({error:'Invalid item quantity.'},400);
      let item;
      if (entry.id !== null && entry.id !== undefined) {
        item = await env.DB.prepare('SELECT id,name,category,price,size FROM menu_items WHERE id=?').bind(Number(entry.id)).first();
        if (!item) return json({error:'A menu item is no longer available. Refresh the menu and try again.'},409);
      } else {
        const price = Number(entry.price);
        if (!clean(entry.name) || !Number.isInteger(price) || price < 0) return json({error:'Invalid cart item. Refresh the menu and try again.'},400);
        item = {id:null,name:clean(entry.name),category:clean(entry.category),price,size:clean(entry.size)};
      }
      const price = Number(item.price);
      total += price * qty;
      lines.push({id:item.id,name:item.name,category:item.category || '',price,qty,size:item.size || ''});
    }
    if (total > 1000000) return json({error:'Order total is too large.'},400);
    const now = new Date();
    const orderNumber = 'MM' + now.toISOString().slice(2,10).replace(/-/g,'') + '-' + crypto.randomUUID().slice(0,6).toUpperCase();
    // Checkout intentionally collects no customer details. Existing NOT NULL columns accept empty strings.
    const inserted = await env.DB.prepare('INSERT INTO orders(order_number,order_type,table_no,customer_name,customer_phone,note,total,status) VALUES(?,?,?,?,?,?,?,?)').bind(orderNumber,type,table,'','', '',total,'Pending').run();
    const orderId = inserted.meta?.last_row_id;
    if (!orderId) throw new Error('Order was saved without an order ID. Check the D1 database schema.');
    const statements = lines.map(line => env.DB.prepare('INSERT INTO order_items(order_id,menu_item_id,item_name,category,unit_price,quantity,size) VALUES(?,?,?,?,?,?,?)').bind(orderId,line.id,line.name,line.category,line.price,line.qty,line.size));
    await env.DB.batch(statements);
    return json({ok:true,orderNumber,total});
  } catch (error) {
    return json({error:'Order could not be saved. ' + (error?.message || 'Check the D1 tables and DB binding.')},500);
  }
}

export async function onRequestGet({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Unauthorized'},401);
  if (!env.DB) return json({error:'Database is not connected.'},503);
  try {
    const {results=[]} = await env.DB.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200').all();
    const ids = results.map(order => order.id);
    let items = [];
    if (ids.length) {
      const placeholders = ids.map(() => '?').join(',');
      const result = await env.DB.prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`).bind(...ids).all();
      items = result.results || [];
    }
    const grouped = {};
    for (const item of items) (grouped[item.order_id] ??= []).push(item);
    return json({orders:results.map(order => ({...order,items:grouped[order.id] || []}))});
  } catch (error) {
    return json({error:'Could not load orders. ' + (error?.message || '')},500);
  }
}
