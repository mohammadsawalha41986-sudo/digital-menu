'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { selectWorkspaceAction } from '@/server/admin/workspace-selection-action';
import type { getWorkspaceSelection } from '@/server/admin/workspace-selection';
import { useAdminLocale } from '../locale';
import { ActionForm } from './components';

export function WorkspaceSelector(selection: Awaited<ReturnType<typeof getWorkspaceSelection>>) {
  const pathname = usePathname();
  const [, routeBusiness, routeBranch] = pathname?.match(/^\/admin\/locations\/([^/]+)\/([^/]+)/) ?? [];
  const [, masterBusiness] = pathname?.match(/^\/admin\/(?:businesses|build)\/([^/]+)/) ?? [];
  const owningRestaurant = masterBusiness && selection.options.find(({ branches }) =>
    branches.some(({ workspaceBusinessId }) => workspaceBusinessId === masterBusiness));
  const owningBranch = owningRestaurant ? owningRestaurant.branches.find(({ workspaceBusinessId }) =>
    workspaceBusinessId === masterBusiness)?.id : undefined;
  const currentId = [routeBusiness, owningRestaurant ? owningRestaurant.id : masterBusiness, selection.businessId]
    .find((id) => selection.options.some((option) => option.id === id)) ?? '';
  return <SelectorForm key={`${pathname}:${selection.businessId}:${selection.branchId}`} options={selection.options}
    currentId={currentId} currentBranch={routeBranch ?? owningBranch ?? (masterBusiness ? '' : selection.branchId)} />;
}

function SelectorForm({ options, currentId, currentBranch }: Pick<Awaited<ReturnType<typeof getWorkspaceSelection>>, 'options'> & {
  currentId: string; currentBranch: string;
}) {
  const { t, locale } = useAdminLocale();
  const [businessId, setBusinessId] = useState(currentId);
  const [branchId, setBranchId] = useState(currentBranch);
  const business = options.find(({ id }) => id === businessId);
  if (!options.length) return null;
  return <nav className="workspace-selector" aria-label="نطاق الإدارة · Admin workspace">
    <ActionForm action={selectWorkspaceAction} submitLabel="فتح · Open" className="workspace-selector__form" keepValues>
      <label>{t('المطعم · Restaurant')}
        <select className="admin__select" name="businessId" value={businessId} required onChange={(event) => {
          const next = options.find(({ id }) => id === event.target.value);
          setBusinessId(event.target.value);
          setBranchId(next && !next.master ? next.branches[0]?.id ?? '' : '');
        }}>
          <option value="" disabled>{t('اختر مطعماً · Select restaurant')}</option>
          {options.map(({ id, label, nameAr }) => <option key={id} value={id}>{locale === 'ar' ? nameAr : label}</option>)}
        </select>
      </label>
      <label>{t('الفرع · Branch')}
        <select className="admin__select" name="branchId" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
          {(!business || business.master) && <option value="">{t('المنيو الرئيسي · Master menu')}</option>}
          {business?.branches.map(({ id, label, nameAr }) => <option key={id} value={id}>{locale === 'ar' ? nameAr : label}</option>)}
        </select>
      </label>
    </ActionForm>
  </nav>;
}
