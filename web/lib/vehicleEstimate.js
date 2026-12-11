const normalize = (value) => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function estimateVehicle(rows, vehicle) {
  const seen = new Set();
  const prices = [];
  for (const row of rows) {
    const specs = row.specs_json || {};
    if (normalize(specs.brand) !== normalize(vehicle.brand) || normalize(specs.model) !== normalize(vehicle.model)) continue;
    if (!Number(specs.year) || Math.abs(Number(specs.year) - Number(vehicle.year)) > 1) continue;
    if (['fuel', 'transmission', 'engine'].some(key => vehicle[key] && normalize(specs[key]) !== normalize(vehicle[key]))) continue;
    if (vehicle.km !== '' && vehicle.km != null) {
      const km = Number(vehicle.km);
      if (specs.km === '' || specs.km == null || !Number.isFinite(Number(specs.km)) || Math.abs(Number(specs.km) - km) > Math.max(20000, km * 0.3)) continue;
    }
    if (!['', 'no'].includes(normalize(specs.plan_ahorro))) continue;
    const price = Number(row.price);
    if (!Number.isFinite(price) || price <= 0) continue;
    const key = JSON.stringify([row.user_id, normalize(row.title), Number(specs.year), Number(specs.km), price]);
    if (seen.has(key)) continue;
    seen.add(key);
    prices.push(price);
  }
  if (prices.length < 3) return null;
  prices.sort((a, b) => a - b);
  const quantile = (p) => {
    const i = (prices.length - 1) * p;
    return Math.round(prices[Math.floor(i)] + (prices[Math.ceil(i)] - prices[Math.floor(i)]) * (i % 1));
  };
  return { count: prices.length, low: quantile(0.25), value: Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length), high: quantile(0.75) };
}
