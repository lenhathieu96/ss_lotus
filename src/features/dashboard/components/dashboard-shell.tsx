'use client';

import { ReactNode, useEffect, useState } from 'react';
import { LogIn, Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@components/ui/button';
import { isLibraryAdmin } from '@features/library/library-repository';
import { authRepository } from '@features/auth/auth-repository';
import { useOptionalPagodaAccess } from '@features/pagodas/pagoda-access-context';
import { clearActivePagodaId, removeStoredActivePagodaId } from '@features/pagodas/pagoda-client';
import { useDashboardAccess } from '@features/auth/components/dashboard-access-context';
import {
  DashboardSidebar, adminLibraryNavigation, isCurrentRoute, publicLibraryNavigation, ritualNavigation, settingsNavigation,
  type NavigationGroup,
} from './dashboard-sidebar';

export function DashboardShell({ children, publicLibrary = false }: { children: ReactNode; publicLibrary?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [libraryAdmin, setLibraryAdmin] = useState(false);
  const dashboardAccess = useDashboardAccess();
  const activePagodaName = useOptionalPagodaAccess()?.activePagoda.name;
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (publicLibrary) return;
    let active = true;
    let retryTimer: number | null = null;
    async function refreshCapability() {
      try {
        const allowed = await isLibraryAdmin();
        if (active) setLibraryAdmin(allowed);
      } catch {
        // A transient provider error preserves the last server-confirmed menu.
      }
    }
    setLibraryAdmin(dashboardAccess?.isLibraryAdmin ?? false);
    const unsubscribe = authRepository.subscribeToSession((session) => {
      if (!session) {
        setLibraryAdmin(false);
      } else {
        window.setTimeout(() => { if (active) void refreshCapability(); }, 0);
      }
    });
    const revalidate = () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => { void refreshCapability(); }, 150);
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') revalidate(); };
    const onRevoked = () => { if (active) setLibraryAdmin(false); };
    window.addEventListener('focus', revalidate);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('ss-lotus:library-admin-revoked', onRevoked);
    return () => {
      active = false;
      unsubscribe();
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('focus', revalidate);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('ss-lotus:library-admin-revoked', onRevoked);
    };
  }, [dashboardAccess?.isLibraryAdmin, publicLibrary]);

  async function signOut() {
    await authRepository.signOut();
    if (dashboardAccess) removeStoredActivePagodaId(dashboardAccess.userId);
    clearActivePagodaId(dashboardAccess?.userId);
    setLibraryAdmin(false);
    router.replace('/login');
    router.refresh();
  }

  const generalItems = publicLibrary
    ? [publicLibraryNavigation]
    : libraryAdmin ? [settingsNavigation, adminLibraryNavigation] : [settingsNavigation];
  const groups: NavigationGroup[] = [
    { label: 'Nghi lễ', items: ritualNavigation },
    { label: 'Chung', items: generalItems },
  ];
  const mobileItems = groups.flatMap((group) => group.items);
  const mobileNavigationClassName = mobileItems.length > 4 ? 'bottom-nav has-five-items' : 'bottom-nav';
  const accountCaption = dashboardAccess?.isLibraryAdmin ? 'Quản trị nền tảng' : 'Quản trị chùa';

  return (
    <div className={sidebarCollapsed ? 'app-shell sidebar-collapsed' : 'app-shell'}>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <DashboardSidebar
        groups={groups}
        pathname={pathname}
        open={menuOpen}
        collapsed={sidebarCollapsed}
        publicLibrary={publicLibrary}
        pagodaName={publicLibrary ? undefined : activePagodaName}
        username={dashboardAccess?.username}
        accountCaption={accountCaption}
        onToggleCollapsed={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onNavigate={() => setMenuOpen(false)}
        onSignOut={() => void signOut()}
      />
      <div className="workspace">
        <header className="topbar">
          <Button className="menu-button" variant="secondary" size="icon" type="button" aria-label="Mở điều hướng" onClick={() => setMenuOpen((open) => !open)}><Menu /></Button>
          <p className="topbar-title">{publicLibrary ? 'Thư viện Phật học' : activePagodaName}</p>
          {publicLibrary && <Button asChild className="profile" variant="secondary"><Link href="/login"><LogIn aria-hidden="true" /> Đăng nhập</Link></Button>}
        </header>
        <main id="main-content">{children}</main>
      </div>
      <nav className={mobileNavigationClassName} aria-label="Điều hướng di động">
        {mobileItems.map(({ to, label, icon: Icon }) => <Link key={to} href={to} className={isCurrentRoute(pathname, to) ? 'active' : ''}><Icon aria-hidden="true" /><span>{label}</span></Link>)}
      </nav>
    </div>
  );
}
