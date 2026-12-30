import { useState } from 'react';
import Link from 'next/link';
import GlobalHeader from '../components/GlobalHeader';
import FooterBlueBar from '../components/FooterBlueBar';
import SeoHead from '../components/SeoHead';
import { vehicleCatalog } from '../lib/vehicleCatalog';

const start = {
  brand: '', model: '', state: 'Santa Fe', city: '', currency: 'USD', maxPrice: '',
  minYear: '', maxYear: '', maxKm: '', fuel: '', transmission: '', financing: '',
  contact_name: '', contact_phone: '', contact_email: '', shareContact: false
};
const styles = {
  page: { minHeight: '100vh', background: '#f4f7fb', color: '#0f172a', fontFamily: 'Arial, sans-serif' },
  main: { maxWidth: 1020, margin: '0 auto', padding: '30px 16px 48px' },
  hero: { color: '#fff', background: 'linear-gradient(115deg,#0f172a,#1d4ed8)', borderRadius: 24, padding: 'clamp(20px,4vw,36px)', marginBottom: 20 },
  box: { background: '#fff', border: '1px solid #dbe5f0', padding: 'clamp(18px,3vw,28px)', borderRadius: 20, boxShadow: '0 12px 35px rgba(15,23,42,.06)' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,210px),1fr))', gap: 14, marginBottom: 16 },
  field: { display: 'grid', gap: 6, fontWeight: 700, minWidth: 0 },
  input: { boxSizing: 'border-box', width: '100%', minWidth: 0, padding: '12px', fontSize: 16, border: '1px solid #94a3b8', borderRadius: 10, color: '#0f172a', background: '#fff' },
  button: { background: '#163f95', color: '#fff', fontSize: 16, fontWeight: 800, border: 0, borderRadius: 12, padding: '14px 22px', cursor: 'pointer' },
  notice: { padding: 14, borderRadius: 10, background: '#eef6ff', marginTop: 14, overflowWrap: 'anywhere' }
};
function Field({ label, children }) {
  return <label style={styles.field}><span>{label}</span>{children}</label>;
}
function Select({ value, onChange, children, required }) {
  return <select required={required} style={styles.input} value={value} onChange={onChange}>{children}</select>;
}
export default function VehicleRequestPage() {
  const [form, setForm] = useState(start);
  const [status, setStatus] = useState({ sending: false });
  const [cancelCode, setCancelCode] = useState('');
  const [cancelStatus, setCancelStatus] = useState('');
  const set = (name, value) => setForm(prev => ({ ...prev, [name]: value, ...(name === 'brand' ? { model: '' } : {}) }));
  const input = (name, extra = {}) => <input style={styles.input} value={form[name]} onChange={e => set(name, e.target.value)} {...extra} />;
  const options = (name, items) => <Select value={form[name]} onChange={e => set(name, e.target.value)}><option value="">Cualquiera</option>{items.map(item => <option key={item}>{item}</option>)}</Select>;
  async function submit(event) {
    event.preventDefault();
    setStatus({ sending: true });
    try {
      const response = await fetch('/api/vehicle-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No pudimos enviar el pedido.');
      setCancelCode(data.cancelCode);
      setStatus({ sent: true, message: form.shareContact ? 'Pedido recibido. Si aparece un auto coincidente, una agencia habilitada podrá contactarte durante los próximos 14 días.' : 'Pedido recibido de forma privada. No compartiremos tu contacto con vendedores.' });
      setForm(start);
    } catch (error) { setStatus({ error: true, message: error.message }); }
  }
  async function cancel(event) {
    event.preventDefault();
    setCancelStatus('Cancelando…');
    try {
      const response = await fetch('/api/vehicle-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cancel', code: cancelCode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No pudimos cancelar.');
      setCancelStatus('Pedido cancelado. Ya no generará nuevas coincidencias.');
      setCancelCode('');
    } catch (error) { setCancelStatus(error.message); }
  }
  const brandMatches = Object.entries(vehicleCatalog.Auto).find(([name]) => name.toLowerCase() === form.brand.toLowerCase())?.[1] || [];
  return (
    <div style={styles.page}>
      <SeoHead title="¿Qué auto buscás? | Casa-Car" description="Dejá tu pedido de auto por marca, modelo, año, kilometraje, localidad y presupuesto. Conocé el nuevo sistema de coincidencias Casa-Car." image="/casa-car-logo.png" url="/pedido-auto" />
      <GlobalHeader />
      <main style={styles.main}>
        <Link href="/autos">← Volver a autos</Link>
        <section style={styles.hero}>
          <p style={{ letterSpacing: 2, fontWeight: 800 }}>CASA-CAR · AUTOS</p>
          <h1 style={{ fontSize: 'clamp(30px,5vw,48px)', margin: '8px 0' }}>¿Qué auto estás buscando?</h1>
          <p style={{ fontSize: 18, lineHeight: 1.5, maxWidth: 700 }}>Contanos qué vehículo querés y cuánto podés pagar. Si un aviso coincide con tu búsqueda, podrás recibir una propuesta de una agencia habilitada. No prometemos disponibilidad ni ventas.</p>
        </section>
        <form onSubmit={submit} style={styles.box}>
          <h2>Tu búsqueda</h2>
          <div style={styles.grid}>
            <Field label="Marca">{input('brand', { required: true, maxLength: 60, list: 'vehicle-brands', placeholder: 'Ej. Toyota' })}<datalist id="vehicle-brands">{Object.keys(vehicleCatalog.Auto).sort().map(brand => <option key={brand} value={brand} />)}</datalist></Field>
            <Field label="Modelo">{input('model', { required: true, maxLength: 80, list: 'vehicle-models', placeholder: 'Ej. Corolla' })}<datalist id="vehicle-models">{brandMatches.map(model => <option key={model} value={model} />)}</datalist></Field>
            <Field label="Año desde">{input('minYear', { type: 'number', required: true, min: 1950, max: 2100, step: 1, placeholder: '2020' })}</Field>
            <Field label="Año hasta (opcional)">{input('maxYear', { type: 'number', min: 1950, max: 2100, step: 1 })}</Field>
            <Field label="Kilometraje máximo (opcional)">{input('maxKm', { type: 'number', min: 0, max: 3000000, step: 1, placeholder: '80000' })}</Field>
            <Field label="Combustible">{options('fuel', ['Nafta','Diésel','Nafta/GNC','Eléctrico','Híbrido'])}</Field>
            <Field label="Caja">{options('transmission', ['Manual','Automática','CVT','Semiautomática'])}</Field>
            <Field label="Forma de pago">{options('financing', ['Financiacion disponible','Toma permuta','Contado'])}</Field>
            <Field label="Provincia">{input('state', { required: true, maxLength: 80 })}</Field>
            <Field label="Localidad">{input('city', { required: true, maxLength: 80, list: 'vehicle-cities', placeholder: 'Santa Fe o Santo Tomé' })}<datalist id="vehicle-cities"><option value="Santa Fe" /><option value="Santo Tomé" /><option value="Rafaela" /><option value="Rosario" /></datalist></Field>
            <Field label="Moneda"><Select value={form.currency} required onChange={e => set('currency', e.target.value)}><option>USD</option><option>ARS</option></Select></Field>
            <Field label="Presupuesto máximo">{input('maxPrice', { type: 'number', required: true, min: 1, max: 100000000000, step: 1, placeholder: '15000' })}</Field>
          </div>
          <h2>Tu contacto</h2>
          <div style={styles.grid}>
            <Field label="Nombre">{input('contact_name', { autoComplete: 'given-name', required: true, maxLength: 60 })}</Field>
            <Field label="WhatsApp (con código de país)">{input('contact_phone', { type: 'tel', autoComplete: 'tel', placeholder: '+54 9 …' })}</Field>
            <Field label="Email (opcional si dejás WhatsApp)">{input('contact_email', { type: 'email', autoComplete: 'email', maxLength: 160 })}</Field>
          </div>
          <p>Necesitamos un medio de contacto válido para responder a tu pedido. El pedido se guarda de forma privada.</p>
          <label style={{ ...styles.field, display: 'flex', alignItems: 'flex-start', gap: 10, margin: '16px 0', fontWeight: 500, lineHeight: 1.5 }}>
            <input type="checkbox" checked={form.shareContact} onChange={e => set('shareContact', e.target.checked)} style={{ width: 20, height: 20, flexShrink: 0 }} />
            <span>Autorizo a Casa-Car a compartir mi nombre y contacto con titulares de avisos de autos que coincidan con mi búsqueda y tengan acceso Business habilitado, durante un máximo de 14 días. Mi contacto no se publicará en el portal. Si no marco esta opción, mi pedido queda privado y no se comparte con vendedores.</span>
          </label>
          <button style={styles.button} type="submit" disabled={status.sending}>{status.sending ? 'Guardando…' : 'Enviar mi pedido'}</button>
          {status.message && <div role={status.error ? 'alert' : 'status'} style={{ ...styles.notice, ...(status.error ? { background: '#fff1f2', color: '#9f1239' } : {}) }}>{status.message}</div>}
        </form>
        <section style={{ ...styles.box, marginTop: 20 }}>
          <h2>Cancelar un pedido</h2>
          <p>Guardá el código privado que recibís al enviar tu pedido. Podés usarlo para dejar de generar coincidencias. No compartas ese código.</p>
          <form onSubmit={cancel}>
            <Field label="Código privado de cancelación"><input style={styles.input} required value={cancelCode} onChange={e => setCancelCode(e.target.value)} autoComplete="off" /></Field>
            <button style={{ ...styles.button, marginTop: 12 }} type="submit">Cancelar pedido</button>
            {cancelStatus && <p role="status">{cancelStatus}</p>}
          </form>
        </section>
        <section style={{ ...styles.box, marginTop: 20 }}>
          <h2>¿Tenés una agencia o querés vender tu auto?</h2>
          <p>Publicá tus primeros avisos en Casa-Car y conocé las herramientas de coincidencias del Plan Business. Estamos incorporando stock y pedidos de compradores.</p>
          <Link href="/publicar" style={{ color: '#1d4ed8', fontWeight: 800 }}>Publicar un auto</Link>{' · '}<Link href="/planes" style={{ color: '#1d4ed8', fontWeight: 800 }}>Ver planes</Link>
        </section>
      </main>
      <FooterBlueBar />
    </div>
  );
}
