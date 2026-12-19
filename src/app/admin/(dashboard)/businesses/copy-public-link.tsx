'use client';

import { AdminLabel } from '@/app/admin/locale';

import { useState } from 'react';

export function CopyPublicLink({ path }: { path: string }) {
  const [message, setMessage] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setMessage('نُسخ الرابط · Link copied');
    } catch {
      setMessage('تعذّر النسخ · Could not copy the link');
    }
  };
  return <>
    <button type="button" className="admin__button admin__button--small admin__button--secondary" onClick={() => void copy()}><AdminLabel value={"نسخ الرابط · Copy link"} /></button>
    {message && <span role="status">{message}</span>}
  </>;
}
