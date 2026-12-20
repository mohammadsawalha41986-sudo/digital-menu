'use client';

import { useEffect, useState } from 'react';
import { brandTokensToStyle } from '@/design/brand';
import SabahApp, { type SabahAppProps } from './sabah/SabahApp';
import { previewProps, type MenuDraft } from './menu-draft';

export default function DraftMenu(props: SabahAppProps) {
  const [drafts, setDrafts] = useState<MenuDraft[]>([]);
  const draft = drafts.at(-1);
  const [closed, setClosed] = useState<MenuDraft>();
  const view = drafts.reduce(previewProps, props);
  const active = draft !== closed ? draft : undefined;
  const choices = active?.choices;
  const example =
    choices && !choices.ids.length
      ? view.menuItems?.find((item) => !item.isUnavailable && !item.noPrice)
      : undefined;
  const dish =
    example && choices
      ? { ...example, choices: [...(example.choices ?? []), choices.group] }
      : choices && view.menuItems?.find((item) => choices.ids.includes(item.id));
  const delivery = active?.focus === 'delivery';
  const brand = [...drafts].reverse().find((d) => d.brand)?.brand;
  useEffect(() => {
    if (window.parent === window || !new URLSearchParams(location.search).has('sidePreview')) return;
    function receive(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === window.parent &&
        event.data?.type === 'menu-draft'
      ) {
        setDrafts(
          Array.isArray(event.data.drafts) ? event.data.drafts : event.data.draft ? [event.data.draft] : [],
        );
      }
    }
    window.addEventListener('message', receive);
    window.parent.postMessage('menu-ready', location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[data-profile-root]');
    if (!root || !brand) return;
    const previous = root.style.cssText;
    for (const key of ['page', 'card', 'price', 'sale']) root.style.removeProperty('--brand-menu-' + key);
    for (const [key, value] of Object.entries(brandTokensToStyle(brand)))
      root.style.setProperty(key, String(value));
    return () => {
      root.style.cssText = previous;
    };
  }, [brand]);

  useEffect(() => {
    if (!draft) return;
    const frame = requestAnimationFrame(() => {
      const item =
        draft.dish?.id ??
        draft.discount?.ids[0] ??
        draft.move?.ids[0] ??
        draft.dishes?.[0]?.id ??
        draft.adjustment?.ids[0];
      const selectors = {
        hero: '#hero',
        menu: '#menu-items-container',
        offers: '#daily-offers,[data-offers-strip]',
        channels: '[data-v5-delivery-bar]',
        location: '#google-location,footer',
        footer: 'footer',
        loyalty: '[data-noriva-loyalty]',
        delivery: '[data-delivery-status]',
        welcome: '[data-welcome]',
        navigation: '[data-category-rail],[data-category-navigation],[data-v5-category-rail]',
      };
      const planned = draft.planFocus && document.querySelector('[data-plan-id="'+CSS.escape(draft.planFocus)+'"]');
      if (planned && !draft.collection) {
        planned.scrollIntoView({block:'start'});
        return;
      }
      if (draft.collection) {
        const selector = {
          savings: '[data-smart-shelf="smart-offers"]',
          chef: '[data-smart-shelf="smart-chefs-pick"]',
          recent: '#smart-recent',
          deals: '[data-deals-section]',
        }[draft.collection];
        const section =
          (planned || document.querySelector(selector)) ??
          (draft.collection === 'recent'
            ? document.querySelector('[data-smart-shelf="smart-new-shelf"]')
            : null);
        window.parent.postMessage(
          { type: 'collection-result', id: draft.collection, visible: !!section },
          location.origin,
        );
        if (section)
          window.scrollBy(
            0,
            section.getBoundingClientRect().top -
              (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sf-sticky')) || 150),
          );
        return;
      }
      const target = draft.focus
        ? document.querySelector(selectors[draft.focus])
        : item
          ? document.querySelector('[data-item="' + CSS.escape(item) + '"]')
          : draft.category
            ? document.getElementById(draft.category.id)
            : draft.offer
              ? document.querySelector('[data-offer="' + CSS.escape(draft.offer.key) + '"]')
              : null;
      if (draft.choices || draft.focus === 'delivery') {
        const group = draft.choices ? document.getElementById('choice-' + draft.choices.group.key) : target;
        group?.scrollIntoView({ block: 'center', behavior: 'instant' });
        return;
      }
      if (target) window.scrollBy(0, target.getBoundingClientRect().top - 150);
      else if (draft.focus === 'hero') window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [draft]);
  return (
    <SabahApp
      {...view}
      previewPanel={
        active && (dish || delivery || active.focus === 'welcome')
          ? {
              dish,
              delivery,
              km: active.deliveryKm,
              welcome: active.focus === 'welcome',
              close: () => setClosed(active),
            }
          : undefined
      }
    />
  );
}
