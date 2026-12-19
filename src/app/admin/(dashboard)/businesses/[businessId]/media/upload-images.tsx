'use client';

import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useEffect, useRef, useState } from 'react';
import { ActionForm } from '../../../components';
import type { ActionState } from '@/server/admin/actions';

const allowed = ['image/jpeg', 'image/png', 'image/webp'];

type Upload = (previous: ActionState, data: FormData) => Promise<ActionState>;

export function UploadImages({ upload }: { upload: Upload }) {
  const [files, setFiles] = useState<File[]>([]);

  async function save(_: ActionState, data: FormData): Promise<ActionState> {
    if (!files.length) return { error: 'اختر صورًا · Choose images' };
    const errors: string[] = [];
    for (const file of files) {
      data.set('file', file);
      const result = await upload({}, data);
      if (result.error) errors.push(`${file.name}: ${result.error}`);
    }
    if (errors.length) return { error: errors.join(' · ') };
    setFiles([]);
    return { ok: true, message: 'تم رفع الصور · Images uploaded' };
  }

  return <ActionForm action={save} submitLabel="رفع الصور · Upload images">
    <label className="admin__field admin__card" onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => { event.preventDefault(); setFiles(Array.from(event.dataTransfer.files)); }}><AdminLabel value={"اختر الصور أو اسحبها هنا · Choose or drop images"} /><input className="admin__input" type="file" multiple accept={allowed.join(',')} onChange={(event) => setFiles(Array.from(event.target.files ?? []))} />
    </label>
    <label className="admin__field"><AdminLabel value={"نوع الصورة · Image type"} /><select className="admin__select" name="kind" defaultValue="ITEM_IMAGE">
        {['ITEM_IMAGE', 'CATEGORY_IMAGE', 'OFFER_IMAGE', 'LOGO', 'OG_IMAGE', 'GALLERY'].map((kind) => <option key={kind}>{kind}</option>)}
      </select>
    </label>
    {files.map((file, index) => <CropPreview key={`${file.name}-${index}-${file.lastModified}`} file={file}
      onCrop={(crop) => setFiles((current) => current.map((entry, i) => i === index ? crop : entry))} />)}
  </ActionForm>;
}

function CropPreview({ file, onCrop }: { file: File; onCrop: (file: File) => void }) {
  const previewRef = useRef<HTMLImageElement>(null);
  const supported = allowed.includes(file.type);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supported || !previewRef.current) return;
    const preview = URL.createObjectURL(file);
    previewRef.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [file, supported]);

  async function crop() {
    try {
      const image = previewRef.current;
      if (!image) return;
      await image.decode();
      const width = Math.min(image.naturalWidth, image.naturalHeight * 1.6) / zoom;
      const height = width / 1.6;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(Math.min(width, 1600)));
      canvas.height = Math.max(1, Math.round(canvas.width / 1.6));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image editing unavailable');
      context.drawImage(image, (image.naturalWidth - width) * x / 100, (image.naturalHeight - height) * y / 100,
        width, height, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9));
      if (!blob || blob.type !== 'image/webp') throw new Error('WebP editing unavailable');
      onCrop(new File([blob], `${file.name.replace(/\.[^.]+$/, '')}-crop.webp`, { type: blob.type }));
    } catch {
      setError('تعذّر قص الصورة · Could not crop the image');
    }
  }

  return <details className="admin__card">
    <summary>{file.name}</summary>
    {supported ? <>
      <div style={{ aspectRatio: '16 / 10', overflow: 'hidden', maxWidth: '24rem' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <AdminAttributes><img ref={previewRef} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${x}% ${y}%`, transform: `scale(${zoom})`, transformOrigin: `${x}% ${y}%` }} /></AdminAttributes>
      </div>
      <div className="admin__grid">
        <label><AdminLabel value={"تكبير · Zoom "} /><input type="range" min="1" max="3" step=".05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
        <label><AdminLabel value={"أفقي · Horizontal "} /><input type="range" value={x} onChange={(event) => setX(Number(event.target.value))} /></label>
        <label><AdminLabel value={"عمودي · Vertical "} /><input type="range" value={y} onChange={(event) => setY(Number(event.target.value))} /></label>
      </div>
      <button type="button" className="admin__button admin__button--secondary" onClick={crop}><AdminText ar={"اعتماد القص"} en={"Apply crop"} both={"اعتماد القص · Apply crop"} /></button>
    </> : <p><AdminText ar={"صيغة غير مدعومة"} en={"Unsupported format"} both={"صيغة غير مدعومة · Unsupported format"} /></p>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
