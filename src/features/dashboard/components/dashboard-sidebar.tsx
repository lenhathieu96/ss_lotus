'use client';

import type { ComponentType } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Flame, Heart, LogIn, LogOut, Settings } from 'lucide-react';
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
export const publicLibraryNavigation: NavigationItem = { to: '/thu-vien', label: 'Thư viện', icon: BookOpen };

export function isCurrentRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

type SidebarProps = Readonly<{
  groups: NavigationGroup[];
  pathname: string;
  open: boolean;
  collapsed: boolean;
  publicLibrary: boolean;
  pagodaName?: string;
  username?: string;
  accountCaption?: string;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
  onSignOut: () => void;
}>;

export function DashboardSidebar({
  groups, pathname, open, collapsed, publicLibrary, pagodaName, username, accountCaption,
  onToggleCollapsed, onNavigate, onSignOut,
}: SidebarProps) {
  const className = `sidebar${open ? ' open' : ''}${collapsed ? ' collapsed' : ''}`;
  const initial = (username ?? '?').charAt(0).toUpperCase();

  return (
    <aside className={className} aria-label="Điều hướng chính">
      <div className="sidebar-top">
        <div className="brand"><LotusSeal className="brand-seal" /><div><strong>SS Lotus</strong><small className="sidebar-caption">{publicLibrary ? 'Thư viện Phật học' : 'Quản trị chùa'}</small></div></div>
        <Button className="sidebar-collapse-toggle" variant="ghost" size="icon-sm" type="button" aria-label={collapsed ? 'Mở rộng điều hướng' : 'Thu gọn điều hướng'} onClick={onToggleCollapsed}>
          {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
        </Button>
      </div>
      {pagodaName && <div className="sidebar-pagoda"><span className="sidebar-pagoda-mark" aria-hidden="true">{pagodaName.charAt(0).toUpperCase()}</span><div><b>{pagodaName}</b><small>Chùa đang quản trị</small></div></div>}
      <nav>
        {groups.map((group) => (
          <div className="sidebar-group" key={group.label}>
            <p className="sidebar-group-label">{group.label}</p>
            {group.items.map(({ to, label, icon: Icon }) => (
              <Link key={to} href={to} aria-label={label} title={collapsed ? label : undefined} className={isCurrentRoute(pathname, to) ? 'active' : ''} aria-current={isCurrentRoute(pathname, to) ? 'page' : undefined} onClick={onNavigate}>
                <Icon aria-hidden="true" /><span>{label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      {publicLibrary
        ? <Button asChild className="logout" variant="ghost"><Link href="/login" aria-label="Đăng nhập" title={collapsed ? 'Đăng nhập' : undefined}><LogIn aria-hidden="true" /> <span>Đăng nhập</span></Link></Button>
        : <div className="sidebar-account">
          <span className="sidebar-avatar" aria-hidden="true">{initial}</span>
          <div className="sidebar-account-text"><b>{username ?? 'Tài khoản'}</b><small>{accountCaption}</small></div>
          <Button className="logout" variant="ghost" size="icon-sm" type="button" onClick={onSignOut} aria-label="Đăng xuất" title="Đăng xuất"><LogOut aria-hidden="true" /></Button>
        </div>}
    </aside>
  );
}
