'use client';

import { useActionState } from 'react';
import { createAsadDraftsAction } from '@/server/admin/asad-actions';
import type { ActionState } from '@/server/admin/actions';

export function AsadDraftsForm({ businessId }: { businessId: string }) {
  const initialState: ActionState = {};
  const [state, submit, pending] = useActionState(() => createAsadDraftsAction(businessId), initialState);
  return (
    <section className="admin__card" lang="ar" dir="rtl" aria-labelledby="asad-drafts-title">
      <h2 id="asad-drafts-title">مسودات شعبيات أسد</h2>
      <p>أضف الأصناف الجديدة إلى منيو مسودة. راجع الوصفات والمعدات ثم أكمل الأسعار والصور والسعرات والإضافات ومسببات الحساسية قبل النشر.</p>
      <form action={submit}>
        <button className="admin__button" type="submit" disabled={pending}>
          {pending ? 'جارٍ تجهيز المسودات…' : 'تجهيز مسودات الأصناف'}
        </button>
        {state.error ? <p role="alert">{state.error}</p> : null}
        {state.message ? <p role="status">{state.message}</p> : null}
      </form>
    </section>
  );
}
