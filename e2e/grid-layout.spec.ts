import { expect, test } from '@playwright/test';

/**
 * The adaptive dish grid on the Grid Lab menu (`/m/DEM008`), whose sections
 * hold 1, 2, 3, 4, 5, 6, 7, 8, 9, 11 and 20 dishes, plus a last featured
 * section (a horizontal lead card, then its other three dishes in the grid;
 * the per-section loop below reads those three as a section of 3). Columns follow the
 * menu's content width; no section ends on a lone card beside an empty
 * space — that card spans the row (2 columns) or two columns (3 and 4) as a
 * horizontal card; the dishes keep the restaurant's order.
 */

const MENU = '/m/DEM008';
const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 20];
const WIDTHS: Array<[width: number, columns: number]> = [
  [320, 1],
  [360, 2],
  [375, 2],
  [390, 2],
  [430, 2],
  [768, 2],
  [1024, 3],
  [1280, 4],
  [1440, 4],
  [1920, 4],
];

/** Widths at which the featured lead card is checked. */
const FEATURED_WIDTHS = [360, 390, 768, 1024, 1440];
/** The tallest a horizontal (row) card may be, by the width its grid has. */
const maxRowHeight = (contentWidth: number) => (contentWidth < 900 ? 190 : 230);

type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number };
type Card = {
  id: string;
  box: Box;
  /** The photo frame (or the no-photo stripe) and the text body. */
  descriptionHeight: number;
  lead: Box | null;
  body: Box | null;
};
type Section = {
  count: number;
  direction: string;
  tracks: number[];
  gap: number;
  gridWidth: number;
  cards: Card[];
  buttons: Array<{ width: number; height: number }>;
  clippedTitles: string[];
};

const sideBySide = (a: Box, b: Box) =>
  a.top < b.bottom - 1 && b.top < a.bottom - 1 && (a.right <= b.left + 1 || b.right <= a.left + 1);
const stacked = (top: Box, below: Box) => top.bottom <= below.top + 1;

for (const lang of ['ar', 'en'] as const) {
  for (const [width, columns] of WIDTHS) {
    test.describe(`${lang} at ${width}px`, () => {
      const phone = width < 768;
      test.use({
        viewport: { width, height: 900 },
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: phone ? 2 : 1,
        contextOptions: { reducedMotion: 'reduce' },
      });

      test(`every section ends intentionally in ${columns} column(s)`, async ({ page }) => {
        await page.addInitScript(() => sessionStorage.setItem('sf-welcome:DEM008', '1'));
        await page.goto(`${MENU}?lang=${lang}`);
        await expect(page.locator('#menu-items-container section[data-category]').first()).toBeVisible();

        await page.evaluate(() => document.fonts.ready.then(() => true));
        const { overflow, sections } = await page.evaluate(() => {
          const box = (el: Element | null) => {
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
          };
          const found = [...document.querySelectorAll('#menu-items-container section[data-category]')].flatMap(
            (section) => {
              const grid = section.querySelector('[data-section-layout="grid"]');
              if (!grid) return [];
              const style = getComputedStyle(grid);
              const cards = [...grid.querySelectorAll('[data-item]')];
              return [
                {
                  count: cards.length,
                  direction: style.direction,
                  tracks: style.gridTemplateColumns.split(' ').map(parseFloat),
                  gap: parseFloat(style.columnGap) || 0,
                  gridWidth: grid.getBoundingClientRect().width,
                  cards: cards.map((card) => ({
                    id: card.getAttribute('data-item') ?? '',
                    box: box(card)!,
                    descriptionHeight: box(card.querySelector('.sf-card__desc'))?.height ?? 0,
                    lead: box(card.querySelector(':scope > .sf-card-media, :scope > .sf-card__stripe')),
                    body: box(card.querySelector(':scope > .sf-card__body')),
                  })),
                  buttons: cards.flatMap((card) =>
                    [...card.querySelectorAll('button')].map((b) => ({
                      width: b.getBoundingClientRect().width,
                      height: b.getBoundingClientRect().height,
                    })),
                  ),
                  clippedTitles: cards
                    .map((card) => card.querySelector('h3'))
                    .filter((h): h is HTMLHeadingElement => Boolean(h) && h!.scrollWidth > h!.clientWidth + 1)
                    .map((h) => h.textContent ?? ''),
                },
              ];
            },
          );
          return {
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            sections: found,
          };
        });

        // (a) Nothing runs off the side of the page.
        expect(overflow).toBeLessThanOrEqual(0);

        // Every dish count of the fixture is drawn as a grid section.
        expect([...new Set(sections.map((s) => s.count))].sort((a, b) => a - b)).toEqual(COUNTS);

        for (const section of sections as Section[]) {
          const label = `section of ${section.count}`;
          expect(section.tracks, `${label}: columns`).toHaveLength(columns);
          const track = section.tracks[0]!;

          // Rows by their top edge, in reading order within each row.
          const rtl = section.direction === 'rtl';
          const rows: Card[][] = [];
          for (const card of [...section.cards].sort((a, b) => a.box.top - b.box.top)) {
            const row = rows.find((r) => Math.abs(r[0]!.box.top - card.box.top) <= 2);
            if (row) row.push(card);
            else rows.push([card]);
          }
          for (const row of rows) row.sort((a, b) => (rtl ? b.box.right - a.box.right : a.box.left - b.box.left));

          // (b) The first row holds as many cards as fit; every row but the last is full.
          expect(rows[0], `${label}: first row`).toHaveLength(Math.min(section.count, columns));
          rows.slice(0, -1).forEach((row, index) => expect(row, `${label}: row ${index + 1} is full`).toHaveLength(columns));

          const rowCards = new Set<string>();
          if (columns === 1) {
            for (const card of section.cards) rowCards.add(card.id);
          }
          // Regression: every grid card keeps its track width, including the last.
          for (const card of section.cards) {
            expect(Math.abs(card.box.width - track), `${label}: regular card width`).toBeLessThanOrEqual(2);
          }

          // Long descriptions must grow the row instead of disappearing under an ellipsis.
          for (const card of section.cards) {
            if (card.id === 'GL-5-2') {
              const description = page.locator('[data-item="GL-5-2"] .sf-card__desc').first();
              await expect(description).toContainText(lang === 'ar' ? 'وسلطة خضراء منعشة.' : 'a crisp, refreshing green salad.');
              // Measure the text lines against their clipping ancestor. The paragraph's
              // scrollWidth can include overhanging glyphs even with overflow visible.
              const visible = await description.evaluate(el => {
                const style = getComputedStyle(el);
                const bounds = el.closest('[data-item]')!.getBoundingClientRect();
                const range = document.createRange();
                range.selectNodeContents(el);
                const lines = Array.from(range.getClientRects());
                return {
                  clamp: style.webkitLineClamp,
                  overflow: style.overflow,
                  multiline: lines.length > 1,
                  outside: lines.filter(r => r.top < bounds.top - 1 || r.bottom > bounds.bottom + 1 ||
                    r.left < bounds.left - 1 || r.right > bounds.right + 1).length,
                };
              });
              expect(visible).toEqual({clamp: 'none', overflow: 'visible', multiline: true, outside: 0});
            }
            if (rowCards.has(card.id)) {
              expect(card.box.height, `${label}: ${card.id} row card is compact`).toBeLessThanOrEqual(
                maxRowHeight(section.gridWidth) + Math.max(0, card.descriptionHeight - 36),
              );
            }
            expect(card.lead, `${label}: ${card.id} has a photo frame or stripe`).not.toBeNull();
            expect(card.body, `${label}: ${card.id} has a body`).not.toBeNull();
            if (rowCards.has(card.id)) {
              // The horizontal card: the photo beside the text, not above it.
              expect(sideBySide(card.lead!, card.body!), `${label}: ${card.id} is a horizontal card`).toBe(true);
            } else {
              expect(stacked(card.lead!, card.body!), `${label}: ${card.id} is a regular card`).toBe(true);
            }
          }

          // (c) The visual order is the restaurant's order.
          expect(rows.flat().map((c) => c.id), `${label}: order`).toEqual(section.cards.map((c) => c.id));

          // (d) Every add button is a comfortable touch target.
          for (const button of section.buttons) {
            expect(button.width, `${label}: button width`).toBeGreaterThanOrEqual(44);
            expect(button.height, `${label}: button height`).toBeGreaterThanOrEqual(44);
          }

          // (e) No dish name is cut off at the side.
          expect(section.clippedTitles, `${label}: clipped names`).toEqual([]);
        }
      });

      if (FEATURED_WIDTHS.includes(width)) {
        test('the featured lead is a compact horizontal card', async ({ page }) => {
          await page.addInitScript(() => sessionStorage.setItem('sf-welcome:DEM008', '1'));
          await page.goto(`${MENU}?lang=${lang}`);
          const section = page.locator('#menu-items-container section[data-category]:has([data-section-layout="featured"])');
          await expect(section).toHaveCount(1);
          await section.scrollIntoViewIfNeeded();

          const lead = await section.locator('[data-card-size="wide"]').evaluate((card) => {
            const box = (el: Element | null) => {
              if (!el) return null;
              const r = el.getBoundingClientRect();
              return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
            };
            return {
              id: card.getAttribute('data-item'),
              box: box(card)!,
              lead: box(card.querySelector(':scope > .sf-card-media, :scope > .sf-card__stripe')),
              body: box(card.querySelector(':scope > .sf-card__body')),
              contentWidth: card.closest('[data-section-layout="featured"]')!.getBoundingClientRect().width,
            };
          });
          expect(lead.id).toBe('GL-F-1');
          expect(lead.lead).not.toBeNull();
          expect(lead.body).not.toBeNull();
          // Photo beside the body at every width, never stacked above it.
          expect(sideBySide(lead.lead!, lead.body!), 'featured lead is horizontal').toBe(true);
          expect(lead.box.height, 'featured lead is compact').toBeLessThanOrEqual(maxRowHeight(lead.contentWidth));
          if (width >= 1024) {
            expect(lead.box.width, 'featured lead is capped at 48rem').toBeLessThanOrEqual(769);
          }
        });
      }
    });
  }
}
