import crypto from 'crypto';
import { supabaseAdmin } from '../../lib/supabaseAdmin';
import { checkRateLimit } from '../../lib/server/rateLimit';
import { validateVehicleRequest, VEHICLE_REQUEST_TYPE, VEHICLE_REQUEST_SOURCE, VEHICLE_MATCH_DAYS } from '../../lib/businessVehicleMatches.mjs';

const hash = token => crypto.createHash('sha256').update(token).digest('hex');

async function cancelRequest(body, res) {
  const parts = typeof body.code === 'string' ? body.code.trim().split('.') : [];
  const [id, token] = parts;
  if (parts.length !== 2 || !/^[a-f0-9-]{36}$/i.test(id || '') || !/^[a-f0-9]{64}$/i.test(token || '')) {
    return res.status(400).json({ error: 'Código de cancelación inválido.' });
  }
  const { data, error } = await supabaseAdmin.from('search_requests').select('id,details,status')
    .eq('id', id).eq('request_type', VEHICLE_REQUEST_TYPE).eq('source', VEHICLE_REQUEST_SOURCE).maybeSingle();
  if (error) return res.status(500).json({ error: 'No pudimos cancelar el pedido. Intentá más tarde.' });
  let expected;
  try { expected = JSON.parse(data?.details || '{}').cancelHash; } catch {}
  if (typeof expected !== 'string' || !/^[a-f0-9]{64}$/.test(expected) ||
      !crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(hash(token), 'hex'))) {
    return res.status(400).json({ error: 'Código de cancelación inválido.' });
  }
  if (data.status === 'cancelado') return res.status(200).json({ ok: true });
  const update = await supabaseAdmin.from('search_requests').update({ status: 'cancelado' })
    .eq('id', id).eq('request_type', VEHICLE_REQUEST_TYPE).eq('source', VEHICLE_REQUEST_SOURCE);
  if (update.error) return res.status(500).json({ error: 'No pudimos cancelar el pedido. Intentá más tarde.' });
  return res.status(200).json({ ok: true });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  if (!checkRateLimit(req, res, { name: 'vehicle-requests', limit: 8, windowMs: 60 * 60 * 1000 })) return;
  const body = req.body || {};
  try {
    if (body.action === 'cancel') return await cancelRequest(body, res);
    let validated;
    try { validated = validateVehicleRequest(body); } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    const token = crypto.randomBytes(32).toString('hex');
    const id = crypto.randomUUID();
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
    const payload = {
      id, request_type: VEHICLE_REQUEST_TYPE, source: VEHICLE_REQUEST_SOURCE, category: 'Autos',
      operation: 'Compra', budget_currency: validated.currency, budget_max: validated.maxPrice,
      zones: validated.criteria.city + ', ' + validated.criteria.state,
      details: JSON.stringify({ ...validated.criteria, cancelHash: hash(token) }),
      contact_name: validated.name, contact_phone: validated.phone, contact_email: validated.email,
      status: 'nuevo',
      ip_hash: hash(ip + ':' + (process.env.SEARCH_REQUEST_SALT || 'vehicle-requests')),
      user_agent: String(req.headers['user-agent'] || '').slice(0, 240),
    };
    const { error } = await supabaseAdmin.from('search_requests').insert(payload);
    if (error) return res.status(500).json({ error: 'No pudimos guardar el pedido. Intentá más tarde.' });
    return res.status(201).json({ ok: true, cancelCode: id + '.' + token, matchDays: VEHICLE_MATCH_DAYS });
  } catch {
    return res.status(500).json({ error: 'No pudimos procesar el pedido. Intentá más tarde.' });
  }
}
