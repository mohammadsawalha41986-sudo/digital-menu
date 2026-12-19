
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { parseWorkingHours, TIMEZONE_OPTIONS, WEEKDAYS } from '@/server/business/hours';
import { roleAtLeast } from '@/server/tenancy/context';
import { updateWorkingHoursAction } from '@/server/admin/actions';
import { HoursForm } from '../businesses/[businessId]/hours/hours-form';

export const dynamic = 'force-dynamic';

export default async function LocationsPage() {
  const user = await requireUser();
  const membership = { some: { userId: user.id } };
  const branches = await prisma.branch.findMany({
    where: user.role === 'SUPER_ADMIN' ? {} : {
      OR: [{ memberships: membership }, { business: { memberships: membership } }],
    },
    orderBy: [{ businessId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true, businessId: true, key: true, nameAr: true, nameEn: true, workingHours: true, isActive: true,
      memberships: { where: { userId: user.id }, select: { role: true } },
      business: { select: {
        publicId: true, nameAr: true, nameEn: true,
        memberships: { where: { userId: user.id }, select: { role: true } },
      } },
    },
  });

  return (
    <>
      <h1 className="admin__title"><AdminText ar={"أوقات الفروع"} en={"Branch hours"} both={"Branch hours · أوقات الفروع"} /></h1>
      {branches.length === 0 ? <p><AdminLabel value={"No branches assigned. لا توجد فروع معيّنة."} /></p> : null}
      {branches.map((branch) => {
        const hours = parseWorkingHours(branch.workingHours);
        const permissions = [...branch.memberships, ...branch.business.memberships];
        const canEdit = user.role === 'SUPER_ADMIN' || permissions.some(({ role }) => roleAtLeast(role, 'MANAGER'));
        return (
          <section key={branch.id} className="admin__panel">
            <h2><Link href={`/admin/locations/${branch.businessId}/${branch.id}`}>{branch.business.nameEn ?? branch.business.nameAr} · {branch.nameEn ?? branch.nameAr}</Link></h2>
            {branch.isActive ? <Link href={`/m/${branch.business.publicId}/b/${encodeURIComponent(branch.key)}`}><AdminLabel value={"Public branch menu"} /></Link> : null}
            {canEdit ? (
              <HoursForm
                action={updateWorkingHoursAction.bind(null, branch.businessId, { kind: 'branch', branchId: branch.id })}
                hours={hours} timezones={TIMEZONE_OPTIONS}
              />
            ) : hours ? (
              <>
                <p>{hours.timezone}</p>
                <dl>
                  {WEEKDAYS.map((day) => {
                    const entry = hours.days[day];
                    if (!entry) return null;
                    return <div key={day}><dt>{day}</dt><dd>{entry.closed ? <AdminLabel value={"Closed · مغلق"} /> : entry.intervals.map(({ opens, closes }) => `${opens}–${closes}`).join(', ')}</dd></div>;
                  })}
                </dl>
              </>
            ) : <p><AdminLabel value={"No branch-specific hours."} /></p>}
          </section>
        );
      })}
    </>
  );
}
