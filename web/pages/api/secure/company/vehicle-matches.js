import { requireUser } from '../../../../lib/auth';
import { getSupabaseServer } from '../../../../lib/supabaseServer';
import { getListingLimitState } from '../../../../lib/listingLimits';
import { matchBusinessVehicles, VEHICLE_REQUEST_TYPE, VEHICLE_REQUEST_SOURCE, VEHICLE_MATCH_DAYS } from '../../../../lib/businessVehicleMatches.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const db = getSupabaseServer();
    const state = await getListingLimitState(db, user);
    if (!state.ownerMode && (!state.membershipActive || state.planKey !== 'BUSINESS')) return res.status(403).end();
    const { data: listings, error: listingError } = await db.from('listings')
      .select('id,title,category,listing_type,status,country,state,city,currency,price,price_on_request,expires_at,specs_json')
      .eq('user_id', user.id).eq('status', 'active').in('category', ['Auto', 'Autos']);
    if (listingError) throw listingError;
    if (!listings?.length) return res.status(200).json({ configured: true, matches: [] });
    const now = Date.now();
    const { data: requests, error: requestError } = await db.from('search_requests')
      .select('id,request_type,source,category,operation,status,created_at,budget_currency,budget_max,details,contact_name,contact_phone,contact_email')
      .eq('request_type', VEHICLE_REQUEST_TYPE).eq('source', VEHICLE_REQUEST_SOURCE).eq('category', 'Autos')
      .eq('status', 'nuevo').gte('created_at', new Date(now - VEHICLE_MATCH_DAYS * 86400000).toISOString())
      .order('created_at', { ascending: false }).limit(1000);
    if (requestError) throw requestError;
    return res.status(200).json({ configured: true, matches: matchBusinessVehicles(requests ?? [], listings, now).slice(0, 200) });
  } catch {
    return res.status(500).json({ error: 'No se pudieron consultar las coincidencias de autos.' });
  }
}
