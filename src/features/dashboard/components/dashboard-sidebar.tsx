'use client';

import type { ComponentType } from 'react';
import { BookOpen, Flame, Heart, LogOut, Settings } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@components/ui/button';
import { LotusSeal } from '@components/brand/lotus-seal';

export type NavigationItem = Readonly<{ to: string; label: string; icon: ComponentType<{ 'aria-hidden'?: 'true' }> }>;
export type NavigationGroup = Readonly<{ label: string; items: NavigationItem[] }>;

export const ritualNavigation: NavigationItem[] = [
  { to: '/households', label: 'Cầu An', icon: Heart },
  { to: '/huong-linh', label: 'Hương linh', icon: Flame },
];
export const settingsNavigation: NavigationItem = { to: '/settings', label: 'Cài đặt', icon: Settings };
export const adminLibraryNavigation: NavigationItem = { to: '/admin/thu-vien', label: 'Thư viện', icon: BookOpen };

export function isCurrentRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

type SidebarProps = Readonly<{
  groups: NavigationGroup[];
  pathname: string;
  open: boolean;
  username?: string;
  accountCaption?: string;
  onNavigate: () => void;
  onSignOut: () => void;
}>;

export function DashboardSidebar({
  groups, pathname, open, username, accountCaption,
  onNavigate, onSignOut,
}: SidebarProps) {
  const className = `sidebar${open ? ' open' : ''}`;
  const initial = (username ?? '?').charAt(0).toUpperCase();

  return (
    <aside className={className} aria-label="Điều hướng chính">
      <div className="sidebar-top">
        <div className="brand"><LotusSeal className="brand-seal" /><div><strong>SS Lotus</strong><small className="sidebar-caption">Quản trị chùa</small></div></div>
      </div>
      <nav>
        {groups.map((group) => (
          <div className="sidebar-group" key={group.label}>
            <p className="sidebar-group-label">{group.label}</p>
            {group.items.map(({ to, label, icon: Icon }) => (
              <Link key={to} href={to} aria-label={label} className={isCurrentRoute(pathname, to) ? 'active' : ''} aria-current={isCurrentRoute(pathname, to) ? 'page' : undefined} onClick={onNavigate}>
                <Icon aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-account">
        <span className="sidebar-avatar" aria-hidden="true">{initial}</span>
        <div className="sidebar-account-text"><b>{username ?? 'Tài khoản'}</b><small>{accountCaption}</small></div>
        <Button className="logout" variant="ghost" size="icon-sm" type="button" onClick={onSignOut} aria-label="Đăng xuất" title="Đăng xuất"><LogOut aria-hidden="true" /></Button>
      </div>
    </aside>
  );
}
