'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export function OrderAlerts({ latest }: { latest: string | null }) {
  const router = useRouter();
  const last = useRef(latest);
  const audio = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, 8000);
    return () => {
      window.clearInterval(poll);
      void audio.current?.close();
      audio.current = null;
    };
  }, [router]);

  useEffect(() => {
    if (latest === last.current) return;
    last.current = latest;
    if (!latest) return;
    if (!audio.current || audio.current.state !== 'running') return;
    const tone = audio.current.createOscillator();
    const volume = audio.current.createGain();
    volume.gain.value = 0.08;
    tone.frequency.value = 700;
    tone.connect(volume).connect(audio.current.destination);
    tone.start();
    tone.stop(audio.current.currentTime + 0.22);
  }, [latest]);

  const [current, setCurrent] = useState(latest);
  if (current !== latest) {
    setCurrent(latest);
    if (latest) setNotice(true);
  }

  async function enable() {
    try {
      audio.current ??= new AudioContext();
      await audio.current.resume();
      setEnabled(audio.current.state === 'running');
      setSoundError(audio.current.state !== 'running');
    } catch {
      setSoundError(true);
    }
  }

  return <div className="admin__actions">
    <button type="button" className="admin__button" disabled={enabled} onClick={() => void enable()}>
      {enabled ? <AdminLabel value={"التنبيه الصوتي مفعّل · Sound alerts on"} /> : <AdminLabel value={"تفعيل التنبيه الصوتي · Enable sound alerts"} />}
    </button>
    {notice && <p role="status"><AdminText ar={"طلب جديد"} en={"New order"} both={"طلب جديد · New order"} /></p>}
    {soundError && <p role="status"><AdminText ar={"التنبيه الصوتي غير متاح"} en={"Sound alerts unavailable"} both={"التنبيه الصوتي غير متاح · Sound alerts unavailable"} /></p>}
  </div>;
}

export function PrintOrder() {
  return <button className="admin__button" type="button" onClick={() => window.print()}><AdminLabel value={"طباعة · Print"} /></button>;
}
