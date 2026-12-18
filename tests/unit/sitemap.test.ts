import { describe, expect, it, vi } from 'vitest';
const findMany = vi.hoisted(() => vi.fn());
vi.mock('@/server/db/client', () => ({ prisma: { business: { findMany } } }));
vi.mock('@/lib/env', () => ({ getEnv: () => ({ PUBLIC_URL: 'https://menu.example.com' }) }));
import sitemap from '@/app/sitemap';

describe('public menu sitemap', () => {
  it('keeps opted-in published restaurants, active branches and live legacy fallback, excluding redirected or deleted branches', async () => {
    findMany.mockResolvedValueOnce([{ publicId: 'DG9PP1', updatedAt: new Date('2026-12-17'), branches: [{ key: 'sahafa' }] }]);
    const entries = await sitemap();
    const options = findMany.mock.calls[0]![0];
    expect(options.where).toEqual({ status: 'ACTIVE', indexProfile: true });
    expect(options.select.branches.where).toEqual({
      isActive: true, deletedAt: null,
      OR: [{ workspaceBusinessId: null }, { legacyMenuFallback: true, workspaceBusiness: { status: 'DRAFT' } }],
    });
    expect(entries.map((entry) => entry.url)).toEqual([
      'https://menu.example.com/m/DG9PP1', 'https://menu.example.com/m/DG9PP1/b/sahafa',
    ]);
    expect(entries[1]!.alternates?.languages).toEqual({
      ar: 'https://menu.example.com/m/DG9PP1/b/sahafa?lang=ar',
      en: 'https://menu.example.com/m/DG9PP1/b/sahafa?lang=en',
    });
  });
});
