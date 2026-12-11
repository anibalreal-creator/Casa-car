import { getSupabaseServer } from '../../lib/supabaseServer';
import { estimateVehicle } from '../../lib/vehicleEstimate';
import { getVehicleMarket } from '../../lib/vehicleMarket';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }
  const { category, country, currency, brand, model, year, km = '', fuel = '', transmission = '', engine = '' } = req.query;
  if (![category, country, currency, brand, model, year, km, fuel, transmission, engine].every(v => typeof v === 'string' && v.length <= 80) ||
      !['Auto', 'Camión', 'Moto'].includes(category) || !/^[A-Z]{3}$/.test(currency) ||
      !country.trim() || !brand.trim() || !model.trim() || !/^\d{4}$/.test(year) ||
      Number(year) < 1900 || Number(year) > new Date().getFullYear() + 1 || (km && !/^\d{1,8}$/.test(km))) {
    return res.status(400).json({ error: 'Datos de vehículo inválidos.' });
  }
  const vehicle = { brand, model, year, km, fuel, transmission, engine };
  const marketRequest = getVehicleMarket({ category, country, currency, ...vehicle }).catch(() => ({ status: 'unavailable' }));
  let estimate = null;
  let internalUnavailable = false;
  try {
    const { data, error } = await getSupabaseServer().from('listings')
      .select('title,user_id,price,specs_json').eq('status', 'active').eq('listing_type', 'venta')
      .eq('category', category).eq('currency', currency).eq('country', country)
      .gt('price', 0).or('price_on_request.is.null,price_on_request.eq.false')
      .order('created_at', { ascending: false }).order('id').limit(1000);
    if (error) throw error;
    estimate = estimateVehicle(data || [], vehicle);
  } catch {
    internalUnavailable = true;
  }
  return res.status(200).json({ estimate, internalUnavailable, market: await marketRequest });
}
