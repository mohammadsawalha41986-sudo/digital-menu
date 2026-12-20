import { expect, it } from 'vitest';
import { collectionsFromForm, readCollections } from '@/templates/street-food/sabah/collections';
import { readDeviceSectionStyles } from '@/templates/street-food/sabah/section-layout';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { previewProps } from '@/templates/street-food/menu-draft';

it('uses the same presentation for an unsaved collection and a published one', () => {
  const data = new FormData();
  data.set('chef:visible', 'on');
  data.set('chef:layout', 'carousel');
  data.set('chef:shape', 'circle');
  data.set('recent:visible', 'on');
  data.set('recent:shape', 'portrait');
  data.set('deals:layout', 'list');
  const config = collectionsFromForm(data);
  const base = readStorefrontConfig({ categoryStyle: 'tiles' });
  const preview = previewProps({ storefrontConfig: base }, { config }).storefrontConfig!;
  expect(preview).toEqual(readStorefrontConfig({ ...base, ...config }));
  expect(preview.collectionLayouts?.chef).toEqual({ layout: 'carousel', shape: 'circle' });
  expect(preview.collectionLayouts?.recent.shape).toBe('portrait');
  expect(preview.dealsSection).toBe(false);
  expect(preview.todaysOffersSection).toBe(false);
  expect(preview.chefsPickSection).toBe(true);
  expect(preview.newItemsSection).toBe(true);
  expect(preview.categoryStyle).toBe('tiles');
  expect(base.collectionLayouts).toBeNull();
  expect(base.dealsSection).toBe(true);
});
it('validates the shapes without dropping per-device overrides', () => {
  expect(readCollections({ chef: { shape: 'bad', layout: 'bad' } })?.chef).toEqual({
    layout: 'auto',
    shape: 'auto',
  });
  expect(readDeviceSectionStyles({ mobile: 'list', photoShape: 'rectangle' })).toEqual({
    mobile: 'list',
    tablet: 'inherit',
    desktop: 'inherit',
    photoShape: 'rectangle',
  });
  expect(readDeviceSectionStyles({ photoShape: 'bad' }).photoShape).toBeUndefined();
});
