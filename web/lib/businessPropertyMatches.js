const norm = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function matchBusinessProperties(requests, listings, now = Date.now()) {
  const result = [];
  for (const request of requests) {
    if (!request?.shareContact || !request.id || !request.city || !request.subtype ||
        !Array.isArray(request.zones) || !request.zones.length ||
        !Array.isArray(request.bedrooms) || !request.bedrooms.length ||
        !['venta', 'alquiler'].includes(request.operation) || !request.currency ||
        !(Number(request.maxPrice) > 0) || !(Date.parse(request.expiresAt) > now)) continue;
    const phone = String(request.senderPhone || '').replace(/\D/g, '');
    const email = request.emailVerified && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.email || '') ? request.email : '';
    for (const listing of listings) {
      if (listing.price_on_request || !listing.city || !listing.zone || !(Number(listing.price) > 0) ||
          (listing.expires_at && Date.parse(listing.expires_at) <= now) ||
          norm(request.city) !== norm(listing.city) || norm(request.subtype) !== norm(listing.subtype) ||
          !request.zones.some(zone => norm(zone) === norm(listing.zone)) ||
          listing.rooms == null || listing.rooms === '' || !request.bedrooms.includes(Number(listing.rooms)) ||
          request.operation !== listing.listing_type || norm(request.currency) !== norm(listing.currency) ||
          Number(listing.price) > Number(request.maxPrice) * 1.1 ||
          (request.minPrice && Number(listing.price) < Number(request.minPrice) * 0.9)) continue;
      result.push({
        id: request.id, listingId: listing.id, listingTitle: listing.title,
        name: request.name, source: request.source, date: request.date, details: request.details,
        currency: request.currency, maxPrice: request.maxPrice, zones: request.zones,
        phone: /^[1-9]\d{9,14}$/.test(phone) ? phone : '', email,
      });
    }
  }
  return result;
}
