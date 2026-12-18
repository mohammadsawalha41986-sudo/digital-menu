import { catalogueMetadata, renderAsadCatalogue } from '@/server/profile/asad-catalogue';
import type { SearchParams } from '@/server/profile/render';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ publicId: string; categoryKey: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ publicId, categoryKey }, query] = await Promise.all([params, searchParams]);
  return catalogueMetadata(publicId, { categoryKey }, query);
}

export default async function CategoryPage({ params, searchParams }: {
  params: Promise<{ publicId: string; categoryKey: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ publicId, categoryKey }, query] = await Promise.all([params, searchParams]);
  return renderAsadCatalogue(publicId, { categoryKey }, query);
}
