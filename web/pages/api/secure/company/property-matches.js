import { requireUser } from '../../../../lib/auth';
import { getSupabaseServer } from '../../../../lib/supabaseServer';
import { getListingLimitState } from '../../../../lib/listingLimits';
import { matchBusinessProperties } from '../../../../lib/businessPropertyMatches';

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
    const feed = await db.storage.from('business-property-requests').download('active.json');
    if (feed.error) throw feed.error;
    const requests = JSON.parse(await feed.data.text());
    if (!Array.isArray(requests)) throw new Error('Invalid request feed');
    const { data, error } = await db.from('listings')
      .select('id,title,subtype,city,zone,rooms,listing_type,currency,price,price_on_request,expires_at')
      .eq('user_id', user.id).eq('status', 'active').in('category', ['Propiedad', 'Propiedades']);
    if (error) throw error;
    return res.status(200).json({ configured: true, matches: matchBusinessProperties(requests, data ?? []).slice(0, 200) });
  } catch {
    return res.status(500).json({ error: 'No se pudieron cargar las coincidencias.' });
  }
}
