import ListingDetail, { getListingServerSideProps } from '../../listing/[id]';
import { getListingDetailHref } from '../../../lib/listingRoutes';
import { getListingSeoSlug } from '../../../lib/seo';
import { categoryLabel } from '../../../lib/category';
import { slugify } from '../../../lib/slugify';

export async function getServerSideProps(context) {
  const slug = context.params?.slug;
  const category = context.params?.category;
  if (!slug || !category) return { notFound: true };
  const result = await getListingServerSideProps(context, { slug, category });
  const item = result?.props?.initialItem;
  if (!item?.id) return result;
  // Only redirect an exact alias; never redirect a mismatched category or listing.
  if (slugify(categoryLabel(item.category || 'general')) !== category ||
      slugify(getListingSeoSlug(item)) !== slug) return { notFound: true };
  return { redirect: { destination: getListingDetailHref(item.id), permanent: true } };
}

export default ListingDetail;
