import { combinePropertyEstimates, estimateProperty } from '../../lib/propertyEstimate';
import { getSupabaseServer } from '../../lib/supabaseServer';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const target = req.body || {};
  const required = ['country', 'state', 'city', 'zone', 'subtype', 'currency'];
  const land = ['Terreno', 'Cochera'].includes(target.subtype);
  const validNumber = value => ['string', 'number'].includes(typeof value) && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0;
  if (!required.every(key => typeof target[key] === 'string' && target[key].trim() && target[key].length <= 100) ||
      !['Casa', 'Departamento', 'Terreno', 'Cochera'].includes(target.subtype) || !['USD', 'ARS'].includes(target.currency) ||
      !validNumber(target[land ? 'total_surface' : 'surface']) || Number(target[land ? 'total_surface' : 'surface']) <= 0 ||
      (!land && !['A refaccionar', 'Bueno', 'Muy bueno', 'Excelente'].includes(target.condition)) ||
      !['total_surface', 'rooms', 'bathrooms', 'antiquity'].every(key => target[key] == null || target[key] === '' || validNumber(target[key]))) {
    return res.status(400).json({ error: 'Revisá los datos de ubicación, superficie y estado.' });
  }
  try {
    const sales = JSON.parse(process.env.CASA_CAR_VERIFIED_PROPERTY_SALES || '[]');
    if (!Array.isArray(sales)) throw new Error('Invalid closing records');
    const now = Date.now();
    const closed = estimateProperty(sales, target, now);
    if (!closed) return res.status(200).json({ estimate: null });
    let published = null;
    try {
      const { data, error } = await getSupabaseServer().from('listings')
        .select('country,state,city,zone,subtype,currency,price,surface,rooms,bathrooms,specs_json,created_at,address')
        .in('category', ['Propiedad', 'Propiedades']).eq('status', 'active').eq('listing_type', 'venta')
        .eq('currency', target.currency).eq('country', target.country).ilike('city', target.city.replace(/[%_\\]/g, ''))
        .gt('price', 0).or('price_on_request.is.null,price_on_request.eq.false')
        .order('created_at', { ascending: false }).limit(500);
      if (error) throw error;
      published = estimateProperty(data.map(row => ({ ...row, source: 'Casa-Car', closedAt: row.created_at,
        propertyKey: row.address, total_surface: row.specs_json?.total_surface || (target.subtype === 'Cochera' ? row.surface : undefined),
        antiquity: row.specs_json?.antiquity, condition: row.specs_json?.condition,
      })), target, now, true);
    } catch {
      // An unavailable listing source must not invalidate verified sales.
    }
    return res.status(200).json({ estimate: combinePropertyEstimates(closed, published), publishedCount: published?.count || 0 });
  } catch {
    return res.status(503).json({ error: 'La consulta no está disponible.' });
  }
}
