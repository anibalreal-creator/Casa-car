import { useEffect, useState } from 'react';
import { secureFetch } from '../lib/secureClient';

export default function BusinessPropertyMatches() {
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    secureFetch('/api/secure/company/property-matches', { signal: controller.signal, cache: 'no-store' })
      .then(response => {
        if (response.status === 403) return { unavailable: true };
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [refresh]);
  if (!result || result.unavailable) return null;
  return (
    <section aria-labelledby="business-matches-title" style={{ borderTop: '1px solid #d1d5db', paddingBlock: 16 }}>
      <h2 id="business-matches-title">Coincidencias con mis propiedades</h2>
      <button type="button" onClick={() => setRefresh(value => value + 1)}>Actualizar coincidencias</button>
      <div aria-live="polite">
        {result.error ? <p>No se pudieron consultar las coincidencias.</p> :
          !result.configured ? <p>La fuente de pedidos todavía no está conectada.</p> :
          !result.matches.length ? <p>No hay coincidencias vigentes.</p> :
          result.matches.map(match => {
            const path = '/listing/' + encodeURIComponent(match.listingId);
            const link = new URL(path, window.location.origin).href;
            const message = encodeURIComponent('Hola, te contacto por tu búsqueda. Tengo esta propiedad para ofrecerte: ' + link);
            return (
              <article key={match.id + ':' + match.listingId} style={{ borderBottom: '1px solid #d1d5db', paddingBlock: 12, overflowWrap: 'anywhere' }}>
                <strong><a href={path}>{match.listingTitle}</a></strong>
                <p>{[match.name, match.source, match.date].filter(Boolean).join(' · ')}</p>
                <p>{match.zones.join(', ')} · Hasta {match.currency} {Number(match.maxPrice).toLocaleString('es-AR')}</p>
                {match.details && <p>{match.details} <strong>· Por verificar</strong></p>}
                {match.phone ? <a href={'https://wa.me/' + match.phone + '?text=' + message} target="_blank" rel="noopener noreferrer">Ofrecer por WhatsApp · +{match.phone}</a> :
                  match.email ? <a href={'mailto:' + encodeURIComponent(match.email) + '?body=' + message}>Enviar por email · {match.email}</a> :
                  <span>Contacto no disponible</span>}
              </article>
            );
          })}
      </div>
    </section>
  );
}
