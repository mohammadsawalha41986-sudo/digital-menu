
import { AdminLabel } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { listStaff } from '@/server/admin/user-service';
import { prisma } from '@/server/db/client';
import {
  createStaffAction,
  grantAccessAction,
  setBranchAccessAction,
  resetStaffPasswordAction,
  revokeAccessAction,
  setPlatformRoleAction,
  setStaffActiveAction,
} from '@/server/admin/user-actions';
import { StaffManager } from './manager';
import { ActionForm } from '../components';

export const dynamic = 'force-dynamic';

/**
 * Staff accounts and business grants (§17–§21).
 *
 * Super-admin only, and a 404 rather than a 403 for everyone else: a staff
 * user has no business learning that this screen exists.
 */
export default async function StaffPage() {
  const user = await requireUser();

  if (user.role !== 'SUPER_ADMIN') notFound();

  const [staff, businesses, branches] = await Promise.all([
    listStaff(user),
    prisma.business.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, publicId: true, nameAr: true, nameEn: true },
    }),
    prisma.branch.findMany({
      orderBy: [{ businessId: 'asc' }, { nameAr: 'asc' }],
      select: {
        id: true, nameAr: true, nameEn: true,
        business: { select: { nameAr: true, nameEn: true } },
        memberships: { select: { role: true, user: { select: { name: true, email: true } } } },
      },
    }),
  ]);
  const branchStaff = staff.filter((person) => person.role === 'STAFF');


  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminLabel value={"Staff"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"Accounts, platform roles, and which businesses each person may work on."} /></p>
        </div>
      </header>

      {branches.length > 0 && branchStaff.length > 0 ? (
        <section className="admin__panel" aria-labelledby="branch-access">
          <h2 id="branch-access"><AdminLabel value={"Branch access"} /></h2>
          <ActionForm action={setBranchAccessAction} submitLabel="Save branch access">
            <label className="admin__field"><AdminLabel value={"Staff member"} /><select className="admin__select" name="userId" required>
                {branchStaff.map((person) => <option key={person.id} value={person.id}>{person.name} ({person.email})</option>)}
              </select>
            </label>
            <label className="admin__field"><AdminLabel value={"Branch"} /><select className="admin__select" name="branchId" required>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.business.nameEn ?? branch.business.nameAr} · {branch.nameEn ?? branch.nameAr}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin__field"><AdminLabel value={"Branch permission"} /><select className="admin__select" name="operation">
                <option value="VIEWER"><AdminLabel value={"View branch hours"} /></option>
                <option value="MANAGER"><AdminLabel value={"Edit branch hours"} /></option>
                <option value="revoke"><AdminLabel value={"Revoke branch grant"} /></option>
              </select>
            </label>
          </ActionForm>
          <ul>
            {branches.flatMap((branch) => branch.memberships.map(({ user, role }) => (
              <li key={`${branch.id}/${user.email}`}>
                {user.name} · {branch.business.nameEn ?? branch.business.nameAr} · {branch.nameEn ?? branch.nameAr} · {role}
              </li>
            )))}
          </ul>
        </section>
      ) : null}

      <StaffManager
        currentUserId={user.id}
        staff={staff.map((person) => ({
          ...person,
          lastLoginAt: person.lastLoginAt?.toISOString() ?? null,
          createdAt: person.createdAt.toISOString(),
        }))}
        businesses={businesses.map((business) => ({
          id: business.id,
          label: `${business.nameEn ?? business.nameAr} (${business.publicId})`,
        }))}
        createStaff={createStaffAction}
        grantAccess={grantAccessAction}
        revokeAccess={revokeAccessAction}
        setActive={setStaffActiveAction}
        setRole={setPlatformRoleAction}
        resetPassword={resetStaffPasswordAction}
      />
    </>
  );
}
