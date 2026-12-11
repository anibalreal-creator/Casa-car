import { useState } from 'react';

export default function PropertyEstimate({ formData }) {
  const [condition, setCondition] = useState('');
  const [result, setResult] = useState(null);
  const { country, state, city, zone, subtype, currency, surface, total_surface, rooms, bathrooms, antiquity, listing_type } = formData;
  const land = subtype === 'Terreno' || subtype === 'Cochera';
  const key = JSON.stringify({ country, state, city, zone, subtype, currency, surface, total_surface, rooms, bathrooms, antiquity, condition });
  const current = result?.key === key ? result : null;
  if (listing_type !== 'venta' || !['Casa', 'Departamento', 'Terreno', 'Cochera'].includes(subtype)) return null;

  async function calculate() {
    if (![country, state, city, zone].every(value => value?.trim()) || !(Number(land ? total_surface : surface) > 0) || (!land && !condition)) {
      setResult({ key, error: 'Completá la ubicación, la superficie y, si corresponde, el estado de conservación.' });
      return;
    }
    setResult({ key, loading: true });
    try {
      const response = await fetch('/api/property-estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key });
      const data = await response.json();
      setResult(previous => previous?.key === key ? { key, ...data } : previous);
    } catch {
      setResult(previous => previous?.key === key ? { key, error: 'No se pudo consultar la estimación.' } : previous);
    }
  }

  const money = value => `${currency} ${value.toLocaleString('es-AR')}`;
  return <section style={{ display: 'grid', gap: 10, paddingTop: 12, borderTop: '1px solid #d1d5db' }}>
    <strong>Estimación de valor</strong>
    {!land && <label>Estado de conservación{' '}
      <select value={condition} onChange={event => setCondition(event.target.value)}>
        <option value="">Seleccionar</option>
        {['A refaccionar', 'Bueno', 'Muy bueno', 'Excelente'].map(value => <option key={value}>{value}</option>)}
      </select>
    </label>}
    <button type="button" onClick={calculate} disabled={current?.loading} style={{ justifySelf: 'start', padding: '8px 14px' }}>Estimar valor</button>
    <div aria-live="polite">
      {current?.loading ? 'Buscando comparables…' : current?.error || (current?.estimate ? <>
        <strong>{money(current.estimate.low)} a {money(current.estimate.high)}</strong>
        <div>{money(current.estimate.perSquareMeter)} por m² {subtype === 'Cochera' ? 'total' : land ? 'de terreno' : 'cubierto'}</div>
        <div>{current.estimate.count} ventas verificadas · {current.publishedCount} avisos utilizados</div>
        <small>Estimación orientativa. No reemplaza una tasación profesional.</small>
      </> : current ? 'No hay suficientes ventas verificadas y comparables para estimar un rango confiable.' : null)}
    </div>
  </section>;
}
