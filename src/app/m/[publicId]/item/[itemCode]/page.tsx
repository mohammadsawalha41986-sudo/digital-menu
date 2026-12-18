import { catalogueMetadata, renderAsadCatalogue } from '@/server/profile/asad-catalogue';
import type { SearchParams } from '@/server/profile/render';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ publicId: string; itemCode: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ publicId, itemCode }, query] = await Promise.all([params, searchParams]);
  return catalogueMetadata(publicId, { itemCode }, query);
}

export default async function ItemPage({ params, searchParams }: {
  params: Promise<{ publicId: string; itemCode: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ publicId, itemCode }, query] = await Promise.all([params, searchParams]);
  return renderAsadCatalogue(publicId, { itemCode }, query);
}
