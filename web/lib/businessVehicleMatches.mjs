export const VEHICLE_REQUEST_TYPE = 'vehicle_match_v1';
export const VEHICLE_REQUEST_SOURCE = 'vehicle-request-web-v1';
export const VEHICLE_MATCH_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;
const norm = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const location = value => norm(value).replace(/^santa fe de la vera cruz$/, 'santa fe');
const clean = (value, max) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const integer = value => {
  if (value === '' || value == null || !/^\d+$/.test(String(value))) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
};
const optionalInteger = (value, min, max) => value === '' || value == null ? null : (() => {
  const n = integer(value);
  if (n == null || n < min || n > max) throw new Error('Revisá el año o kilometraje indicado.');
  return n;
})();
const fuelOptions = ['Nafta', 'Diésel', 'Nafta/GNC', 'Eléctrico', 'Híbrido'];
const transmissionOptions = ['Manual', 'Automática', 'CVT', 'Semiautomática'];
const financingOptions = ['Financiacion disponible', 'Toma permuta', 'Contado'];
const selectOption = (value, options) => {
  if (!value) return '';
  const option = options.find(option => norm(option) === norm(value));
  if (!option) throw new Error('Revisá las preferencias del vehículo.');
  return option;
};
const phoneNumber = value => {
  if (typeof value !== 'string') return '';
  if (!/^\+?\d[\d ()-]{7,23}$/.test(value.trim())) return '';
  const phone = value.replace(/\D/g, '');
  return /^[1-9]\d{9,14}$/.test(phone) ? phone : '';
};
const emailAddress = value => {
  const email = clean(value, 160).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
};

export function validateVehicleRequest(body = {}, now = new Date()) {
  const brand = clean(body.brand, 60);
  const model = clean(body.model, 80);
  const state = clean(body.state, 80);
  const city = clean(body.city, 80);
  const currency = clean(body.currency, 3).toUpperCase();
  const maxPrice = integer(body.maxPrice);
  if (!brand || !model || !state || !city) throw new Error('Indicá marca, modelo, provincia y localidad.');
  if (!['USD', 'ARS'].includes(currency) || !maxPrice || maxPrice > 100000000000) throw new Error('Ingresá un presupuesto máximo válido.');
  const maxAllowedYear = now.getUTCFullYear() + 1;
  const minYear = optionalInteger(body.minYear, 1950, maxAllowedYear);
  const maxYear = optionalInteger(body.maxYear, 1950, maxAllowedYear);
  if (minYear == null || (maxYear != null && maxYear < minYear)) throw new Error('Ingresá un rango de años válido.');
  const maxKm = optionalInteger(body.maxKm, 0, 3000000);
  const phone = phoneNumber(body.contact_phone);
  const email = emailAddress(body.contact_email);
  const name = clean(body.contact_name, 60);
  if (!name || (!phone && !email)) throw new Error('Ingresá tu nombre y un WhatsApp con código de país o email válido.');
  if ((body.contact_phone && (!phone || !/^(?:\+|54)/.test(String(body.contact_phone).trim()))) || (body.contact_email && !email)) throw new Error('Revisá el formato de tu contacto. Incluí el código de país en WhatsApp.');
  return {
    criteria: {
      brand, model, state, city, minYear, maxYear, maxKm,
      fuel: selectOption(body.fuel, fuelOptions),
      transmission: selectOption(body.transmission, transmissionOptions),
      financing: selectOption(body.financing, financingOptions),
      shareContact: body.shareContact === true,
    },
    currency, maxPrice, name, phone, email,
  };
}

export function matchBusinessVehicles(requests = [], listings = [], now = Date.now()) {
  const result = [];
  for (const request of requests) {
    if (request?.request_type !== VEHICLE_REQUEST_TYPE || request.source !== VEHICLE_REQUEST_SOURCE ||
        request.category !== 'Autos' || request.status !== 'nuevo' || request.operation !== 'Compra' ||
        !request.id) continue;
    const created = Date.parse(request.created_at);
    if (!Number.isFinite(created) || created > now || created + VEHICLE_MATCH_DAYS * DAY <= now) continue;
    let criteria;
    try { criteria = JSON.parse(request.details); } catch { continue; }
    if (!criteria || criteria.shareContact !== true || !criteria.brand || !criteria.model ||
        !criteria.state || !criteria.city || !['USD', 'ARS'].includes(request.budget_currency) ||
        !(Number(request.budget_max) > 0) || integer(criteria.minYear) == null) continue;
    const phone = phoneNumber(request.contact_phone);
    const email = emailAddress(request.contact_email);
    if (!phone && !email) continue;
    for (const listing of listings) {
      const specs = listing.specs_json || {};
      if (!listing.id || !['auto', 'autos'].includes(norm(listing.category)) ||
          norm(listing.listing_type) !== 'venta' || listing.status !== 'active' ||
          norm(listing.country) !== 'argentina' || listing.price_on_request ||
          !(Number(listing.price) > 0) || Number(listing.price) > Number(request.budget_max) ||
          norm(listing.currency) !== norm(request.budget_currency) || norm(listing.state) !== norm(criteria.state) ||
          location(listing.city) !== location(criteria.city) ||
          norm(specs.brand) !== norm(criteria.brand) || norm(specs.model) !== norm(criteria.model) ||
          (listing.expires_at && !(Date.parse(listing.expires_at) > now)) ||
          (specs.plan_ahorro && norm(specs.plan_ahorro) !== 'no') ||
          [specs.availability_status, specs.deal_status, specs.commercial_status].some(s => /vendid|reservad|no disponible|pausad|inactiv|retirad/i.test(String(s || '')))) continue;
      const year = integer(specs.year);
      const km = integer(specs.km);
      if (year == null || year < criteria.minYear || (criteria.maxYear != null && year > criteria.maxYear) ||
          (criteria.maxKm != null && (km == null || km > criteria.maxKm)) ||
          (criteria.fuel && norm(specs.fuel) !== norm(criteria.fuel)) ||
          (criteria.transmission && norm(specs.transmission) !== norm(criteria.transmission)) ||
          (criteria.financing && norm(specs.financing) !== norm(criteria.financing))) continue;
      result.push({
        id: request.id, listingId: listing.id, listingTitle: listing.title,
        name: clean(request.contact_name, 60), phone, email,
        city: criteria.city, state: criteria.state, brand: criteria.brand, model: criteria.model,
        minYear: criteria.minYear, maxYear: criteria.maxYear, maxKm: criteria.maxKm,
        currency: request.budget_currency, maxPrice: Number(request.budget_max),
        listingPrice: Number(listing.price), createdAt: new Date(created).toISOString(),
        expiresAt: new Date(created + VEHICLE_MATCH_DAYS * DAY).toISOString(),
      });
    }
  }
  return result;
}
