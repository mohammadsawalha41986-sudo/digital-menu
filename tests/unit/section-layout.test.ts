import { describe, expect, it } from 'vitest';
import { effectiveSectionStyle, readDeviceSectionStyles, readSectionBannerPosition, resolveSectionLayout, sectionDevice } from '@/templates/street-food/sabah/section-layout';

// The grid's columns are drawn by sabah.css from the width the menu gives it
// (e2e/grid-layout.spec.ts pins them); here only the choice of layout.
const grid = { kind: 'grid' };

describe('section layout', () => {
  it('every grid section is the same adaptive grid, whatever its dish count', () => {
    for (let count = 1; count <= 9; count += 1) {
      expect(resolveSectionLayout('auto', 'grid', count)).toEqual(grid);
    }
    for (let count = 1; count <= 9; count += 1) {
      expect(resolveSectionLayout('grid', 'large', count)).toEqual(grid);
    }
  });

  it('auto: a lone dish is a regular grid card', () => {
    expect(resolveSectionLayout('auto', 'grid', 1)).toEqual(grid);
    expect(resolveSectionLayout('auto', 'large', 1)).toEqual(grid);
    expect(resolveSectionLayout('auto', 'list', 1)).toEqual(grid);
  });

  it('auto never leads with a wide dish: it follows the restaurant-wide layout, odd counts included', () => {
    expect(resolveSectionLayout('auto', 'grid', 3)).toEqual(grid);
    expect(resolveSectionLayout('auto', 'grid', 5)).toEqual(grid);
    expect(resolveSectionLayout('auto', 'large', 2)).toEqual({ kind: 'large' });
    expect(resolveSectionLayout('auto', 'large', 3)).toEqual({ kind: 'large' });
    expect(resolveSectionLayout('auto', 'list', 4)).toEqual({ kind: 'list' });
  });

  it('keeps the restaurant’s explicit choice', () => {
    expect(resolveSectionLayout('list', 'grid', 1)).toEqual({ kind: 'list' });
    expect(resolveSectionLayout('large', 'grid', 4)).toEqual({ kind: 'large' });
    expect(resolveSectionLayout('large', 'grid', 1)).toEqual(grid);
    expect(resolveSectionLayout('large', 'grid', 0)).toEqual(grid);
    expect(resolveSectionLayout('featured', 'grid', 4)).toEqual({ kind: 'featured', rest: grid });
    expect(resolveSectionLayout('featured', 'grid', 1)).toEqual({ kind: 'featured', rest: null });
    expect(resolveSectionLayout('carousel', 'grid', 6)).toEqual({ kind: 'carousel' });
  });

  it('a slider with too few dishes to scroll shows them whole', () => {
    expect(resolveSectionLayout('carousel', 'grid', 2)).toEqual(grid);
  });
});

describe('independent responsive section presentation', () => {
  it('preserves the existing layout on every device when no overrides exist', () => {
    const styles = readDeviceSectionStyles(null);
    expect(styles).toEqual({ mobile: 'inherit', tablet: 'inherit', desktop: 'inherit' });
    expect(effectiveSectionStyle('large', styles, 'mobile')).toBe('large');
    expect(effectiveSectionStyle('list', styles, 'desktop')).toBe('list');
  });
  it('selects the device override at the actual width and rejects unsupported values', () => {
    const styles = readDeviceSectionStyles({ mobile: 'list', tablet: 'carousel', desktop: 'grid', other: 'bad' });
    expect([320, 844, 1440].map(width => effectiveSectionStyle('auto', styles, sectionDevice(width)))).toEqual(['list', 'carousel', 'grid']);
    expect(sectionDevice(639)).toBe('mobile');
    expect(sectionDevice(640)).toBe('tablet');
    expect(sectionDevice(1024)).toBe('desktop');
    expect(readDeviceSectionStyles({ mobile: 'invalid' }).mobile).toBe('inherit');
  });
  it('supports explicit before, after and hidden placements', () => {
    expect(['before','after','hidden','invalid',null].map(readSectionBannerPosition)).toEqual(['before','after','hidden','after','after']);
  });
});
