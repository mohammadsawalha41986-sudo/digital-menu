'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useAdminLocale } from '@/app/admin/locale';
import type { MenuDraft } from '@/templates/street-food/menu-draft';
import { readDraft, type Field } from './read-draft';
import './menu-workspace.css';

function visibleDrafts(layers: Map<Element, { menu: string; draft?: MenuDraft }>, menu: string) {
  return Array.from(layers.values()).flatMap((layer) =>
    layer.draft && (!layer.menu || layer.menu === menu) ? [layer.draft] : [],
  );
}

export function MenuWorkspace({ businessId, children }: { businessId: string; children: ReactNode }) {
  const path = usePathname();
  const page = path.split('/')[4] ?? '';
  // Operational screens have no customer-facing content and may contain private data.
  if (['analytics', 'customers', 'orders', 'history', 'health', 'compare'].includes(page)) return children;
  return (
    <Editor key={path} businessId={businessId} page={page}>
      {children}
    </Editor>
  );
}

function Editor({ businessId, page, children }: { businessId: string; page: string; children: ReactNode }) {
  const { locale, t } = useAdminLocale();
  const [lang, setLang] = useState(locale === 'en' ? 'en' : 'ar');
  const [open, setOpen] = useState<boolean>();
  const [menu, setMenu] = useState('');
  const [version, setVersion] = useState(0);
  const [drafts, setDrafts] = useState<MenuDraft[]>([]);
  const draft = drafts.at(-1);
  const [sample, setSample] = useState<MenuDraft['details']>();
  // Replace a form's snapshot in place, keeping other unsaved forms and files.
  const layers = useRef(new Map<Element, { menu: string; draft?: MenuDraft; file?: File; url?: string }>());
  const activeMenu = useRef('');
  const [branch, setBranch] = useState('');
  const [visual, setVisual] = useState<Record<string, string>>({});

  const [note, setNote] = useState('');
  const [device, setDevice] = useState(360);
  const [ready, setReady] = useState('');
  const editor = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  const src =
    '/admin/preview/' +
    encodeURIComponent(businessId) +
    '?' +
    new URLSearchParams({
      lang,
      sidePreview: '1',
      v: String(version),
      ...(menu ? { menu } : {}),
      ...(branch ? { branch } : {}),
      ...visual,
      ...(page === 'studio' && drafts.some((d) => d.visibility) ? { studioLayers: '1' } : {}),
    });

  function refresh() {
    for (const layer of layers.current.values()) if (layer.url) URL.revokeObjectURL(layer.url);
    layers.current.clear();
    setDrafts([]);
    setSample(undefined);
    setVisual({});
    setNote('');
    setVersion((v) => v + 1);
  }

  useEffect(() => {
    const snapshots = layers.current;
    const narrow = matchMedia('(max-width: 72rem)');
    function resize() {
      setOpen(!narrow.matches);
    }
    resize();
    narrow.addEventListener('change', resize);
    return () => {
      narrow.removeEventListener('change', resize);
      for (const layer of snapshots.values()) if (layer.url) URL.revokeObjectURL(layer.url);
    };
  }, []);

  useEffect(() => {
    const root = editor.current!;
    let timer: ReturnType<typeof setTimeout>;
    const snapshots = layers.current;
    const saved = () => {
      clearTimeout(timer);
      // Reload the server baseline without wiping an edit made during a save.
      timer = setTimeout(() => setVersion((v) => v + 1), 250);
    };
    function prune(savedNode?: Element) {
      let changed = false;
      for (const [key, layer] of snapshots) {
        if (!root.contains(key) || savedNode?.closest('form,[data-dish-row],[data-quick-item],.dl') === key) {
          if (layer.url) URL.revokeObjectURL(layer.url);
          snapshots.delete(key);
          changed = true;
        }
      }
      if (changed) {
        const remaining = visibleDrafts(snapshots, activeMenu.current);
        setDrafts(remaining);
        setSample(remaining.at(-1)?.details);
        setNote('');
      }
    }
    window.addEventListener('menu-saved', saved);
    const observer = new MutationObserver((changes) => {
      for (const change of changes) {
        const success = '.admin__message--ok,.mg__status--saved';
        if (change.target instanceof Element && change.target.closest(success)) {
          prune(change.target);
          saved();
        }
        for (const node of change.addedNodes) {
          if (node instanceof Element && node.matches(success)) {
            prune(node);
            saved();
          }
        }
      }
      if (changes.some((change) => change.removedNodes.length)) prune();
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('menu-saved', saved);
    };
  }, []);

  useEffect(() => {
    function send() {
      const payload = { type: 'menu-draft', drafts };
      frame.current?.contentWindow?.postMessage(payload, location.origin);
      editor.current
        ?.querySelector<HTMLIFrameElement>('.noriva-studio__frame iframe')
        ?.contentWindow?.postMessage(payload, location.origin);
    }
    function receive(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.data === 'menu-ready' &&
        event.source ===
          editor.current?.querySelector<HTMLIFrameElement>('.noriva-studio__frame iframe')?.contentWindow
      ) {
        send();
        return;
      }
      if (
        event.origin !== location.origin ||
        event.source !== frame.current?.contentWindow ||
        event.data !== 'menu-ready'
      )
        return;
      setReady(src);
      send();
    }
    window.addEventListener('message', receive);
    send();
    return () => window.removeEventListener('message', receive);
  }, [drafts, ready, src]);

  // Reuse the visual studio's validated staff preview parameters only.
  function syncStudio() {
    requestAnimationFrame(() => {
      const visualFrame = editor.current?.querySelector<HTMLIFrameElement>('.noriva-studio__frame iframe');
      if (!visualFrame) return;
      const params = new URL(visualFrame.src).searchParams;
      setVisual(
        Object.fromEntries(
          ['v5Theme', 'previewTone', 'draft', 'campaign', 'branch'].flatMap((k) =>
            params.has(k) ? [[k, params.get(k)!]] : [],
          ),
        ),
      );
      setLang(params.get('lang') === 'en' ? 'en' : 'ar');
      setDevice(visualFrame.width === '1280' ? 1280 : Number(visualFrame.width) >= 640 ? 820 : 360);
    });
  }
  function instant(scope: Element, patch: MenuDraft) {
    const selected = scope.closest<HTMLElement>('[data-preview-menu]')?.dataset.previewMenu ?? '';
    if (selected) {
      activeMenu.current = selected;
      setMenu(selected);
    }
    layers.current.delete(scope);
    layers.current.set(scope, { draft: patch, menu: selected });
    setDrafts(visibleDrafts(layers.current, activeMenu.current));
    setSample(patch.details);
    setNote('');
  }
  function change(field: Field, programmatic = false) {
    if (
      ['search', 'password'].includes(field.type) ||
      (!programmatic && field.type === 'hidden') ||
      ['q', 'query', 'search'].includes(field.name)
    )
      return;
    if (!field.isConnected) return;
    if (field.closest('.options__editor')) {
      setSample(undefined);
      setNote('');
      return;
    }
    if (field.closest('.noriva-studio__preview')) {
      syncStudio();
      return;
    }
    if (field.closest('[data-dish-row]') && field.type === 'checkbox') return;
    const form = field.form;
    const scope =
      field.closest('[data-section-row][data-preview-category]') ??
      form ??
      field.closest('[data-dish-row],[data-price-codes],.dl,.design__preview') ??
      field;
    const photo = (
      field.type === 'file'
        ? (field as HTMLInputElement)
        : scope.querySelector<HTMLInputElement>('input[type=file]')
    )?.files?.[0];
    const previous = layers.current.get(scope);
    const url =
      previous?.file === photo
        ? previous?.url
        : photo && /^image\/(jpeg|png|webp|avif|gif)$/.test(photo.type)
          ? URL.createObjectURL(photo)
          : undefined;
    if (previous?.url && previous.url !== url) URL.revokeObjectURL(previous.url);
    const next = readDraft(field, page, url);
    const selected =
      scope.querySelector<HTMLOptionElement>('option[data-preview-menu]:checked')?.dataset.previewMenu ||
      field.closest<HTMLElement>('[data-preview-menu]')?.dataset.previewMenu ||
      field.closest<HTMLElement>('[data-menu-admin]')?.dataset.menuAdmin ||
      '';
    if (selected) {
      activeMenu.current = selected;
      setMenu(selected);
    }
    const branchKey =
      field.closest<HTMLElement>('[data-branch-hours]')?.dataset.branchHours ??
      field.closest<HTMLElement>('[data-branch-admin]')?.dataset.branchAdmin ??
      '';
    setBranch(branchKey);
    layers.current.delete(scope);
    layers.current.set(scope, { draft: next, file: photo, url, menu: selected });
    const changes = visibleDrafts(layers.current, activeMenu.current);
    setDrafts(changes);
    if (field.closest('.design__preview') && ['ar', 'en'].includes(field.value)) setLang(field.value);
    if (/^(categoryNav:)?(mobile|tablet|desktop)(Columns)?$/.test(field.name)) {
      setDevice(field.name.includes('desktop') ? 1280 : field.name.includes('tablet') ? 820 : 360);
    }
    if (field.name.endsWith('En')) setLang('en');
    if (field.name.endsWith('Ar')) setLang('ar');

    const value =
      field instanceof HTMLSelectElement
        ? field.selectedOptions[0]?.textContent
        : field.type === 'checkbox'
          ? (field as HTMLInputElement).checked
            ? '✓'
            : '—'
          : field.type === 'file'
            ? photo?.name
            : field.value;
    const label =
      field.getAttribute('aria-label') || field.labels?.[0]?.firstChild?.textContent || field.name;
    const name = label?.trim().slice(0, 55) || field.getAttribute('placeholder') || field.name;
    const privateField =
      /secret|token|password|trackingId|api|customerId|redemptionId|notes|scriptUrl|payload/i.test(
        field.name,
      );
    const localValue = privateField ? '•••' : value?.trim().slice(0, 250);
    setNote([name, localValue].filter(Boolean).join(' · '));
    const showLocal =
      !next ||
      [
        'email',
        'website',
        'googleMapsUrl',
        'instagram',
        'tiktok',
        'facebook',
        'linkedin',
        'youtube',
        'sortOrder',
        'parentId',
        'role',
        'ctaUrl',
        'timezone',
        'startsLocal',
        'endsLocal',
      ].includes(field.name);
    setSample(
      next?.details ??
        (showLocal
          ? { title: name || t('معاينة التعديل · Draft preview'), lines: [localValue || '—'], image: url }
          : undefined),
    );
  }
  const title = t('معاينة المنيو · Menu preview');
  const category = draft?.category;
  const scale = 340 / device;
  return (
    <div className="menu-workspace" data-open={open}>
      <div
        className="menu-editor"
        ref={editor}
        onClickCapture={(event) => {
          const el = event.target as Element;
          const themeCard = el.closest<HTMLElement>('[data-v5-theme-card]');
          if ((themeCard || el.closest('.noriva-studio__preview')) && el.closest('button[type=button]'))
            syncStudio();
          const item = el.closest<HTMLElement>('[data-dish-row]');
          const toggle = el.closest<HTMLButtonElement>('.mg__toggle,.mg__eye');
          if (toggle && item?.dataset.dishRow) {
            const visible = toggle.dataset.hidden === 'true';
            instant(toggle, {
              dish: {
                id: item.dataset.dishRow,
                nameAr: item.dataset.previewName,
                isUnavailable: toggle.getAttribute('aria-pressed') === 'true',
              },
              hidden: toggle.classList.contains('mg__eye') && !visible,
            });
          }
          const pick = el.closest<HTMLElement>('[data-library-photo],[data-library-banner]');
          const photo = pick?.querySelector('img')?.getAttribute('src');
          const code = pick?.closest<HTMLElement>('[data-dish-photo]')?.dataset.dishPhoto;
          if (pick && photo && code)
            instant(pick, { dish: { id: code, image: photo, imageSrcSet: undefined } });
          if (pick && photo && pick.dataset.libraryBanner)
            instant(pick, {
              focus: 'hero',
              slide: {
                id: 'banner:draft',
                image: photo,
                tagAr: '',
                tagEn: '',
                price: 0,
                headlineAr: '',
                headlineEn: '',
                subtitleAr: '',
                subtitleEn: '',
              },
            });
          const photoFrame = el.closest<HTMLElement>('.dish-photo__frame');
          const dishCode = photoFrame?.closest<HTMLElement>('[data-dish-photo]')?.dataset.dishPhoto;
          if (photoFrame && dishCode)
            requestAnimationFrame(() => {
              const imagePosition = photoFrame.querySelector('img')?.style.objectPosition;
              if (imagePosition) instant(photoFrame, { dish: { id: dishCode, imagePosition } });
            });
          const container = el.closest(
            '.dl,.hero-banners__item,.design__brand,.noriva-section-order,.design__preview,[data-focal-editor],.studio__pane--design',
          );
          if (!container || !el.closest('button[type=button],.hero-banners__canvas')) return;
          requestAnimationFrame(() => {
            const control = container.querySelector<Field | HTMLButtonElement>(
              '[name=headingAr],[name=colorPrimary],[name=variantKey],[name=showPrices],[data-coordinate],select,button[name=preset]',
            );
            if (control instanceof HTMLButtonElement) {
              const x = container.querySelector<HTMLInputElement>('[name=focalX]');
              if (x) change(x, true);
            } else if (control) change(control);
            else {
              const order = container.querySelector<HTMLInputElement>('[name=pageSectionOrder]');
              if (order) change(order, true);
            }
          });
        }}
        onDragEndCapture={(event) => {
          const order = (event.target as Element)
            .closest('.noriva-section-order')
            ?.querySelector<HTMLInputElement>('[name=pageSectionOrder]');
          if (order) requestAnimationFrame(() => change(order, true));
        }}
        onChangeCapture={(event) => {
          const field = event.target;
          if (
            field instanceof HTMLInputElement ||
            field instanceof HTMLSelectElement ||
            field instanceof HTMLTextAreaElement
          ) {
            if (field.closest('.design__brand,.dl') || field.name === 'operation' || field.name === 'section')
              requestAnimationFrame(() => change(field));
            else change(field);
          }
        }}
      >
        {children}
      </div>
      <aside className="menu-phone" aria-label={title}>
        <div className="menu-phone-bar">
          <button type="button" aria-expanded={!!open} onClick={() => setOpen(!open)}>
            {open ? t('إخفاء · Hide') : title}
          </button>
          {open && (
            <>
              <select
                value={device}
                onChange={(e) => setDevice(Number(e.target.value))}
                aria-label={t('الجهاز · Device')}
              >
                <option value="360">{t('جوال · Phone')}</option>
                <option value="820">{t('لوحي · Tablet')}</option>
                <option value="1280">{t('كمبيوتر · Desktop')}</option>
              </select>
              <button type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
                {lang === 'ar' ? 'EN' : 'عربي'}
              </button>
              <button
                type="button"
                onClick={refresh}
                aria-label={t('إعادة تحميل المنيو المحفوظ · Reload saved menu')}
              >
                ↻
              </button>
            </>
          )}
        </div>
        {open && (
          <>
            <div className="menu-screen">
              <div id="menu-options-preview" />
              <iframe
                ref={frame}
                key={src}
                src={src}
                title={title}
                style={{ width: device, height: 100 / scale + '%', transform: 'scale(' + scale + ')' }}
              />
              {sample && (
                <div className="menu-sample" dir="auto">
                  {sample.image && <span style={{ backgroundImage: 'url("' + sample.image + '")' }} />}
                  <strong>{sample.title}</strong>
                  {sample.lines.map((line, index) => (
                    <p key={index} dir="auto">
                      {line}
                    </p>
                  ))}
                </div>
              )}
              {!sample && category && (category.nameAr || category.nameEn || category.image) && (
                <div className="menu-sample" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                  {category.image && <span style={{ backgroundImage: 'url("' + category.image + '")' }} />}
                  <strong>
                    {lang === 'en' ? category.nameEn || category.nameAr : category.nameAr || category.nameEn}
                  </strong>
                  <p>{lang === 'en' ? category.descriptionEn : category.descriptionAr}</p>
                </div>
              )}
            </div>
            <div className="menu-caption" aria-live="polite">
              <strong>
                {draft?.hidden
                  ? t('مخفي عن الزبائن · Hidden from customers')
                  : draft
                    ? t('معاينة التعديل · Draft preview')
                    : note
                      ? t('معاينة الحقل · Field preview')
                      : ready === src
                        ? title
                        : t('تحميل المعاينة… · Loading preview…')}
              </strong>
              {note && <div dir="auto">{note}</div>}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
