import ListingDetail, { getListingServerSideProps } from './listing/[id]';

export async function getServerSideProps(context) {
  const id = context.query?.id;
  // Reject missing or repeated query values; only the existing public reader
  // may return a published listing.
  if (typeof id !== 'string' || !id.trim()) return { notFound: true };
  const result = await getListingServerSideProps(context, { id });
  const item = result?.props?.initialItem;
  if (!item) return result;
  // Leave private/contact fields out of the initial crawlable HTML; the existing
  // public listing API loads the visible contact and seller enrichment afterwards.
  return {
    ...result,
    props: {
      ...result.props,
      initialItem: { ...item, phone: '', contact_email: '' },
      refreshPublicData: true,
    },
  };
}

export default ListingDetail;
