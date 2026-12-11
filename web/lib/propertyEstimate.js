const normalize = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const positive = value => Number.isFinite(Number(value)) && Number(value) > 0;
const nearby = (reference, target, tolerance) => positive(reference) && Math.abs(Number(reference) / Number(target) - 1) <= tolerance;

export function estimateProperty(sales, target, now = Date.now(), published = false) {
  const land = ['terreno', 'cochera'].includes(normalize(target.subtype));
  const areaKey = land ? 'total_surface' : 'surface';
  const area = Number(target[areaKey]);
  if (!positive(area)) return null;
  const unique = new Set();
  const values = [];
  for (const sale of sales) {
    if (!sale || (!published && sale.verified !== true) || !sale.propertyKey || !sale.source || !positive(sale.price)) continue;
    const closed = Date.parse(sale.closedAt);
    if (!Number.isFinite(closed) || closed > now || now - closed > 180 * 86400000) continue;
    if (['country', 'state', 'city', 'zone', 'subtype', 'currency'].some(key => normalize(sale[key]) !== normalize(target[key]))) continue;
    if (!nearby(sale[areaKey], area, 0.25)) continue;
    if (!land) {
      if (normalize(sale.condition) !== normalize(target.condition)) continue;
      if (positive(target.total_surface) && !nearby(sale.total_surface, target.total_surface, 0.3)) continue;
      if (['rooms', 'bathrooms', 'antiquity'].some(key => target[key] !== '' && target[key] != null &&
        (sale[key] == null || sale[key] === '' || !Number.isFinite(Number(sale[key])) || Math.abs(Number(sale[key]) - Number(target[key])) > (key === 'antiquity' ? 10 : 1)))) continue;
    }
    const key = normalize(sale.propertyKey);
    if (!key || unique.has(key)) continue;
    unique.add(key);
    values.push(Number(sale.price) / Number(sale[areaKey]));
  }
  if (values.length < 5) return null;
  values.sort((a, b) => a - b);
  const quantile = p => {
    const i = p * (values.length - 1);
    return values[Math.floor(i)] + (values[Math.ceil(i)] - values[Math.floor(i)]) * (i % 1);
  };
  const low = quantile(0.25), high = quantile(0.75);
  if (high / low > 1.5) return null;
  return { low: Math.round(low * area), high: Math.round(high * area), perSquareMeter: Math.round(quantile(0.5)), count: values.length };
}

export function combinePropertyEstimates(closed, published) {
  if (!closed || !published) return closed;
  const shift = Math.max(-0.05, Math.min(0.05, (published.perSquareMeter / closed.perSquareMeter - 1) * 0.2));
  return { ...closed, ...Object.fromEntries(['low', 'high', 'perSquareMeter'].map(key => [key, Math.round(closed[key] * (1 + shift))])) };
}
