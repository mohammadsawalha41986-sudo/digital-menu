import { describe, expect, it } from 'vitest';
import { readCategoryNavigation, hasCustomCategoryNavigation, categoryNavigationFromForm } from '@/templates/street-food/sabah/category-navigation';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

describe('independent category navigation', () => {
  it('keeps all existing storefronts on their previous navigation unless explicitly enabled', () => {
    const previous = readStorefrontConfig({preset:'traditional-arabic', categoryStyle:'tiles'});
    expect(previous.categoryStyle).toBe('tiles');
    expect(hasCustomCategoryNavigation(previous.categoryNavigation)).toBe(false);
    expect(previous.categoryNavigation.mobile).toBe('legacy');
  });
  it('preserves separate device settings when the preset changes', () => {
    const config = readStorefrontConfig({ categoryNavigation: {mobile:'circles', tablet:'tabs', desktop:'grid', position:'after-hero'} });
    expect(hasCustomCategoryNavigation(config.categoryNavigation)).toBe(true);
    expect(readStorefrontConfig({...config, categoryStyle:'tiles'}).categoryNavigation).toEqual(config.categoryNavigation);
  });
  it('validates styles, bounds, colors and malformed input', () => {
    expect(readCategoryNavigation({mobile:'invalid', desktop:'icons', background:'url(evil)', active:'#124A91', size:999, gap:-10, columnsDesktop:100, position:'invalid'}))
      .toMatchObject({mobile:'legacy',desktop:'icons',background:null,active:'#124A91',size:120,gap:4,columnsDesktop:8,position:'menu'});
    expect(readCategoryNavigation([])).toEqual(readCategoryNavigation(null));
  });
  it('reads form controls without altering unrelated storefront options', () => {
    const form = new FormData();
    form.set('categoryNav:mobile','circles'); form.set('categoryNav:desktop','landscape');
    form.set('categoryNav:sticky','on'); form.set('categoryNav:all','on');
    form.set('categoryNav:background','#FAF8F4'); form.set('categoryNav:size','72');
    const nav = categoryNavigationFromForm(form);
    expect(nav).toMatchObject({mobile:'circles',desktop:'landscape',sticky:true,all:true,directory:false,background:'#FAF8F4',size:72});
    const existing=readStorefrontConfig({offerPopupEnabled:true, categoryStyle:'pills'});
    const result=readStorefrontConfig({...existing,categoryNavigation:nav});
    expect(result.offerPopupEnabled).toBe(true);
    expect(result.categoryStyle).toBe('pills');
    expect(result.categoryNavigation).toEqual(nav);
  });
});
