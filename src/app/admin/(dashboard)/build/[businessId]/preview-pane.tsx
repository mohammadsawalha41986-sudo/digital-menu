'use client';

import { AdminAttributes, AdminLabel } from '@/app/admin/locale';

import { useEffect, useRef, useState } from 'react';
import { readDraft } from '../../businesses/[businessId]/read-draft';
import type { MenuDraft } from '@/templates/street-food/menu-draft';

/**
 * The live preview, present on every step of the flow.
 *
 * It is an iframe of `/admin/businesses/{id}/preview`, which renders the real
 * profile through the real template with the real data. Nothing here is a
 * mock-up, so what an owner approves is what a customer receives.
 *
 * `version` changes whenever a step reports a successful save, which is what
 * makes the frame reload without the owner pressing anything.
 */

const DEVICES = [
  { key: 'mobile', label: 'Mobile', width: 390, height: 760 },
  { key: 'tablet', label: 'Tablet', width: 834, height: 900 },
  { key: 'desktop', label: 'Desktop', width: 1280, height: 860 },
] as const;

export function PreviewPane({
  businessId,
  version,
  emptyHint,
}: {
  businessId: string;
  version: string;
  emptyHint?: string;
}) {
  const [device, setDevice] = useState<(typeof DEVICES)[number]['key']>('mobile');
  const [locale, setLocale] = useState<'ar' | 'en'>('ar');

  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const main = frame.current?.closest('.build__body')?.querySelector('.build__main');
    const snapshots = new Map<Element, {draft:MenuDraft; url?:string}>();
    function send() {
      const drafts = Array.from(snapshots).filter(([scope])=>scope.isConnected).map(([,layer])=>layer.draft);
      frame.current?.contentWindow?.postMessage({type:'menu-draft',drafts},location.origin);
    }
    function ready(event:MessageEvent) {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data === 'menu-ready') send();
    }
    function edit(event:Event) {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
      const scope = field.form??field;
      const photo = (field.type==='file'?field as HTMLInputElement:field.form?.querySelector<HTMLInputElement>('input[type=file]'))?.files?.[0];
      const url = photo && /^image\/(jpeg|png|webp)$/.test(photo.type) ? URL.createObjectURL(photo) : undefined;
      const draft = readDraft(field,'build',url);
      if(!draft){if(url)URL.revokeObjectURL(url);return;}
      const previous=snapshots.get(scope);
      if(previous?.url) URL.revokeObjectURL(previous.url);
      snapshots.delete(scope);
      snapshots.set(scope,{draft,url});
      if(field.name.endsWith('En'))setLocale('en');
      if(field.name.endsWith('Ar'))setLocale('ar');
      send();
    }
    main?.addEventListener('input',edit);
    window.addEventListener('message',ready);
    return () => {
      for(const {url} of snapshots.values())if(url)URL.revokeObjectURL(url);
      main?.removeEventListener('input',edit);
      window.removeEventListener('message',ready);
    };
  }, [version]);

  const active = DEVICES.find((entry) => entry.key === device)!;

  return (
    <AdminAttributes><aside className="build__preview" aria-label="Live preview">
      <div className="build__preview-bar">
        <AdminAttributes><div className="studio__device-switch" role="group" aria-label="Device">
          {DEVICES.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className="studio__device"
              aria-pressed={device === entry.key}
              onClick={() => setDevice(entry.key)}
            >
              {entry.label}
            </button>
          ))}
        </div></AdminAttributes>

        <AdminAttributes><div className="studio__device-switch" role="group" aria-label="Language">
          <button
            type="button"
            className="studio__device"
            aria-pressed={locale === 'ar'}
            onClick={() => setLocale('ar')}
          ><AdminLabel value={"العربية"} /></button>
          <button
            type="button"
            className="studio__device"
            aria-pressed={locale === 'en'}
            onClick={() => setLocale('en')}
          ><AdminLabel value={"English"} /></button>
        </div></AdminAttributes>
      </div>

      <div className={`build__frame build__frame--${device}`}>
        <AdminAttributes key={`${device}-${locale}-${version}`}><iframe ref={frame}
          key={`${device}-${locale}-${version}`}
          title="Live preview"
          src={`/admin/preview/${businessId}?lang=${locale}&v=${encodeURIComponent(version)}&sidePreview=1`}
          width={active.width}
          height={active.height}
          className="studio__iframe"
        /></AdminAttributes>
      </div>

      <p className="admin__hint">
        {emptyHint ?? 'This is the real menu page, not a mock-up. It updates as you work.'}
      </p>
    </aside></AdminAttributes>
  );
}
