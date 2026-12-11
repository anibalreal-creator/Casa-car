import { estimateVehicle } from './vehicleEstimate';

const categories = { Auto: 'MLA1744', Moto: 'MLA1763', 'Camión': 'MLA58254' };

export async function getVehicleMarket({ category, country, currency, ...vehicle }) {
  if (!/^argentina$/i.test(country.trim())) return { status: 'unsupported' };
  const token = process.env.MERCADOLIBRE_ACCESS_TOKEN;
  if (!token) return { status: 'unavailable' };
  const params = new URLSearchParams({ category: categories[category], q: `${vehicle.brand} ${vehicle.model}`, limit: '50' });
  const response = await fetch(`https://api.mercadolibre.com/sites/MLA/search?${params}`, {
    headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw new Error('Market search failed');
  const { results } = await response.json();
  const ids = new Set();
  const rows = [];
  for (const item of results) {
    if (!item.id || ids.has(item.id) || item.currency_id !== currency || !Array.isArray(item.attributes) ||
        /\b(anticipo|cuota[s]?|adjudicado|plan de ahorro|entrega inicial)\b/i.test(item.title || '')) continue;
    ids.add(item.id);
    const attrs = Object.fromEntries(item.attributes.map(attr => [attr.id, attr]));
    const name = (id) => attrs[id]?.value_name;
    const km = attrs.KILOMETERS?.value_struct;
    rows.push({ title: item.title, user_id: item.seller?.id, price: item.price, specs_json: {
      brand: name('BRAND'), model: name('MODEL'), year: name('VEHICLE_YEAR'),
      km: km?.unit === 'km' ? km.number : undefined, fuel: name('FUEL_TYPE'),
      transmission: name('TRANSMISSION'), engine: name('ENGINE'),
    } });
  }
  const estimate = estimateVehicle(rows, vehicle);
  return { status: estimate ? 'ok' : 'insufficient', estimate };
}
