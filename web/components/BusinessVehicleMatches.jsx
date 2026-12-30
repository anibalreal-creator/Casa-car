import { useEffect, useState } from 'react';
import { secureFetch } from '../lib/secureClient';

export default function BusinessVehicleMatches() {
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    secureFetch('/api/secure/company/vehicle-matches', { signal: controller.signal, cache: 'no-store' })
      .then(response => {
        if (response.status === 401 || response.status === 403) return { unavailable: true };
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [refresh]);
  if (!result || result.unavailable) return null;
  return (
    <section aria-labelledby="vehicle-matches-title" style={{ borderTop: '1px solid #d1d5db', paddingBlock: 16 }}>
      <h2 id="vehicle-matches-title">Coincidencias con mis autos</h2>
      <p>Pedidos de compradores que autorizaron el contacto y coinciden con tus propios avisos vigentes. Los datos de contacto son declarados por los compradores y no están verificados.</p>
      <button type="button" onClick={() => setRefresh(value => value + 1)}>Actualizar coincidencias de autos</button>
      <div aria-live="polite">
        {result.error ? <p>No se pudieron consultar las coincidencias de autos.</p> :
          !result.matches?.length ? <p>Todavía no hay coincidencias vigentes. Publicá tu stock completo para detectar nuevas búsquedas.</p> :
          result.matches.map(match => {
            const path = '/listing/' + encodeURIComponent(match.listingId);
            const link = new URL(path, window.location.origin).href;
            const message = encodeURIComponent('Hola, vi tu pedido en Casa-Car y tengo este auto para ofrecerte: ' + link);
            return (
              <article key={match.id + ':' + match.listingId} style={{ borderBottom: '1px solid #d1d5db', paddingBlock: 12, overflowWrap: 'anywhere' }}>
                <strong><a href={path}>{match.listingTitle}</a></strong>
                <p>{match.brand} {match.model} · Desde {match.minYear}{match.maxYear ? ' hasta ' + match.maxYear : ''}{match.maxKm != null ? ' · Hasta ' + Number(match.maxKm).toLocaleString('es-AR') + ' km' : ''}</p>
                <p>{match.city}, {match.state} · Hasta {match.currency} {Number(match.maxPrice).toLocaleString('es-AR')}</p>
                <p>{match.name} · Vigente hasta {new Date(match.expiresAt).toLocaleDateString('es-AR')}</p>
                {match.phone && <a href={'https://wa.me/' + match.phone + '?text=' + message} target="_blank" rel="noopener noreferrer">Ofrecer por WhatsApp · +{match.phone}</a>}
                {match.phone && match.email && ' · '}
                {match.email && <a href={'mailto:' + encodeURIComponent(match.email) + '?body=' + message}>Enviar por email</a>}
              </article>
            );
          })}
      </div>
    </section>
  );
}
