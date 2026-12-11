import { notFound } from 'next/navigation';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { getPublicProfile } from './repository';
import { renderProfile, type SearchParams } from './render';

export async function renderAsadCatalogue(
  publicId: string,
  page: { categoryKey: string } | { itemCode: string },
  query: SearchParams,
) {
  if (publicId.toUpperCase() !== ASAD_MENU_ID) notFound();
  const branchKey = typeof query.branch === 'string' ? query.branch : undefined;
  const menuKey = typeof query.menu === 'string' ? query.menu : undefined;
  const profile = await getPublicProfile(publicId, { branchKey, menuKey });
  if (!profile || (branchKey && profile.activeBranchKey !== branchKey) || (menuKey && profile.activeMenuKey !== menuKey)) notFound();

  const categories = profile.menus.flatMap(({ categories }) => categories);
  if ('categoryKey' in page) {
    if (!categories.some(({ key }) => key === page.categoryKey)) notFound();
    return renderProfile({ ...profile, storefrontCategory: page.categoryKey }, query);
  }

  if (!categories.some(({ items }) => items.some(({ code }) => code === page.itemCode))) notFound();
  return renderProfile({ ...profile, storefrontItem: page.itemCode }, query);
}
