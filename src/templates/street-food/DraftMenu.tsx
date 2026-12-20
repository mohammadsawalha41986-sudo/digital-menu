'use client';

import { useEffect, useState } from 'react';
import { brandTokensToStyle } from '@/design/brand';
import SabahApp, { type SabahAppProps } from './sabah/SabahApp';
import { previewProps, type MenuDraft } from './menu-draft';

export default function DraftMenu(props: SabahAppProps) {
  const [draft, setDraft] = useState<MenuDraft>();
  useEffect(() => {
    if (window.parent === window || !new URLSearchParams(location.search).has('sidePreview')) return;
    function receive(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === window.parent &&
        event.data?.type === 'menu-draft'
      ) {
        setDraft(event.data.draft);
      }
    }
    window.addEventListener('message', receive);
    window.parent.postMessage('menu-ready', location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-profile-root]');
    if (!root || !draft?.brand) return;
    const previous = root.style.cssText;
    for (const key of ['page', 'card', 'price', 'sale']) root.style.removeProperty('--brand-menu-' + key);
    for (const [key, value] of Object.entries(brandTokensToStyle(draft.brand)))
      root.style.setProperty(key, String(value));
    return () => {
      root.style.cssText = previous;
    };
  }, [draft?.brand]);

  useEffect(() => {
    if (!draft) return;
    const frame = requestAnimationFrame(() => {
      const item = draft.dish?.id ?? draft.discount?.ids[0];
      const target = item
        ? document.querySelector('[data-item="' + CSS.escape(item) + '"]')
        : draft.category
          ? document.getElementById(draft.category.id)
          : draft.offer
            ? document.querySelector('[data-offer="' + CSS.escape(draft.offer.key) + '"]')
            : draft.focus === 'offers'
              ? document.getElementById('daily-offers')
              : draft.focus === 'navigation'
                ? document.querySelector('[data-category-rail], [data-category-navigation]')
                : null;
      if (target) window.scrollBy(0, target.getBoundingClientRect().top - 150);
      else if (draft.focus === 'hero') window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [draft]);
  return <SabahApp {...(draft ? previewProps(props, draft) : props)} />;
}
