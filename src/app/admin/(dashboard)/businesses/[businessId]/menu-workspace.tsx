'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useAdminLocale } from '@/app/admin/locale';
import type { MenuDraft } from '@/templates/street-food/menu-draft';
import { readDraft, type Field } from './read-draft';
import './menu-workspace.css';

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
  const [draft, setDraft] = useState<MenuDraft>();
  const [note, setNote] = useState('');
  const [device, setDevice] = useState(360);
  const [ready, setReady] = useState('');
  const editor = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const file = useRef<{ file: File; url: string } | null>(null);
  const src =
    '/admin/preview/' +
    encodeURIComponent(businessId) +
    '?' +
    new URLSearchParams({ lang, sidePreview: '1', v: String(version), ...(menu ? { menu } : {}) });

  function refresh() {
    setDraft(undefined);
    setNote('');
    setVersion((v) => v + 1);
  }

  useEffect(() => {
    const narrow = matchMedia('(max-width: 72rem)');
    function resize() {
      setOpen(!narrow.matches);
    }
    resize();
    narrow.addEventListener('change', resize);
    return () => {
      narrow.removeEventListener('change', resize);
      if (file.current) URL.revokeObjectURL(file.current.url);
    };
  }, []);

  useEffect(() => {
    const root = editor.current!;
    let timer: ReturnType<typeof setTimeout>;
    const saved = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    };
    window.addEventListener('menu-saved', saved);
    const observer = new MutationObserver((changes) => {
      for (const change of changes) {
        if (
          change.target instanceof Element &&
          change.target.closest('.admin__message--ok,.mg__status--saved')
        )
          saved();
        for (const node of change.addedNodes) {
          if (node instanceof Element && node.matches('.admin__message--ok,.mg__status--saved')) saved();
        }
      }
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
      frame.current?.contentWindow?.postMessage({ type: 'menu-draft', draft }, location.origin);
    }
    function receive(event: MessageEvent) {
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
    if (ready === src) send();
    return () => window.removeEventListener('message', receive);
  }, [draft, ready, src]);

  function change(field: Field) {
    if (
      ['search', 'password', 'hidden'].includes(field.type) ||
      ['q', 'query', 'search'].includes(field.name)
    )
      return;
    const photo = (
      field.type === 'file'
        ? (field as HTMLInputElement)
        : field.form?.querySelector<HTMLInputElement>('input[type=file]')
    )?.files?.[0];
    if (file.current && file.current.file !== photo) {
      URL.revokeObjectURL(file.current.url);
      file.current = null;
    }
    if (!file.current && photo && /^image\/(jpeg|png|webp)$/.test(photo.type)) {
      file.current = { file: photo, url: URL.createObjectURL(photo) };
    }
    const next = readDraft(field, page, file.current?.url);
    if (field.closest('.options__editor')) {
      setNote('');
      setDraft({});
      return;
    }
    const selected =
      (field instanceof HTMLSelectElement && field.selectedOptions[0]?.dataset.previewMenu) ||
      field.closest<HTMLElement>('[data-preview-menu]')?.dataset.previewMenu ||
      field.closest<HTMLElement>('[data-menu-admin]')?.dataset.menuAdmin;
    if (selected) setMenu(selected);
    if (/^(categoryNav:)?(mobile|tablet|desktop)(Columns)?$/.test(field.name)) {
      setDevice(field.name.includes('desktop') ? 1280 : field.name.includes('tablet') ? 820 : 360);
    }
    if (field.name.endsWith('En')) setLang('en');
    if (field.name.endsWith('Ar')) setLang('ar');
    setDraft(next);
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
    setNote([label?.trim().slice(0, 55), value?.slice(0, 100)].filter(Boolean).join(' · '));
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
          const button = (event.target as Element).closest<HTMLButtonElement>(
            '.design__brand button[type=button]',
          );
          if (button?.form) {
            const color = button.form.querySelector<HTMLInputElement>('[name=colorPrimary]');
            if (color) requestAnimationFrame(() => change(color));
          }
        }}
        onChangeCapture={(event) => {
          const field = event.target;
          if (
            field instanceof HTMLInputElement ||
            field instanceof HTMLSelectElement ||
            field instanceof HTMLTextAreaElement
          ) {
            if (field.closest('.design__brand')) requestAnimationFrame(() => change(field));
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
              {category && (category.nameAr || category.nameEn || category.image) && (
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
                      ? t('يظهر في المنيو بعد الحفظ · Updates after save')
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
