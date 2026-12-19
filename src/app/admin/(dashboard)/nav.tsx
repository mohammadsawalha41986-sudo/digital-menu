'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminLocale } from '../locale';
import { restaurantServiceGroups } from './restaurant-nav';
import type { getWorkspaceSelection } from '@/server/admin/workspace-selection';
import { LayoutDashboard, Store, Clock, Truck, Megaphone, Search, Users, KeyRound, UserRound, ChevronDown } from 'lucide-react';

/**
 * The one client component in the admin shell: it needs the current pathname
 * to mark the active link. Everything else stays on the server.
 */
const LINKS = [
  { href: '/admin', label: 'Dashboard', exact: true, superAdminOnly: false },
  { href: '/admin/businesses', label: 'Restaurants', exact: false, superAdminOnly: false },
  { href: '/admin/locations', label: 'Branch hours', exact: false, superAdminOnly: false },
  { href: '/admin/delivery-platforms', label: 'Delivery Platforms', exact: false, superAdminOnly: false },
  { href: '/admin/marketing', label: 'Marketing & Integrations', exact: false, superAdminOnly: false },
  { href: '/admin/search', label: 'Search', exact: false, superAdminOnly: false },
  { href: '/admin/staff', label: 'Staff', exact: false, superAdminOnly: true },
  { href: '/admin/api-keys', label: 'API keys', exact: false, superAdminOnly: true },
  { href: '/admin/account', label: 'Account', exact: false, superAdminOnly: false },
] as const;

const ICONS = [LayoutDashboard, Store, Clock, Truck, Megaphone, Search, Users, KeyRound, UserRound];
export function AdminNav({ isSuperAdmin = false, options }: { isSuperAdmin?: boolean; options: Awaited<ReturnType<typeof getWorkspaceSelection>>['options'] }) {
  const pathname = usePathname();
  const { t, locale } = useAdminLocale();
  const id = pathname.match(/^\/admin\/(?:businesses|build)\/([^/]+)/)?.[1];
  const selected = options.find(option => (option.master && option.id === id) || option.branches.some(branch => branch.workspaceBusinessId === id && id));
  const services = selected && id ? restaurantServiceGroups(id, ['RESTAURANT', 'CAFE', 'BAKERY', 'DESSERT'].includes(selected.type)) : undefined;

  return (
    <nav className="admin__nav" aria-label="Admin">
      {LINKS.map((link, index) => {
        if (link.superAdminOnly && !isSuperAdmin) return null;
        const Icon = ICONS[index]!;
        const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);

        return (
          <Link
            key={link.href}
            href={link.href}
            className="admin__nav-link"
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={17} aria-hidden="true" />{t(link.label)}
          </Link>
        );
      })}
      {services && selected && <div className="noriva-service-nav" aria-label={locale === 'ar' ? 'خدمات المطعم' : 'Restaurant services'} key={id}>
        <div className="noriva-service-nav__title">{locale === 'ar' ? selected.nameAr : selected.label}</div>
        {services.groups.map(({ label, icon: Icon, tabs }) => {
          const active = tabs.some(tab => tab.active(pathname));
          return <details key={label + ':' + active} open={active || undefined}>
            <summary><Icon size={17} aria-hidden="true" /><span>{t(label)}</span><ChevronDown size={15} aria-hidden="true" /></summary>
            <div>{tabs.map(tab => <Link key={tab.key} href={tab.href} className="noriva-service-nav__link" aria-current={tab.active(pathname) ? 'page' : undefined}>{t(tab.label)}</Link>)}</div>
          </details>;
        })}
      </div>}
    </nav>
  );
}
