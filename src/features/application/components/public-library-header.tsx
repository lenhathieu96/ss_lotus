'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, LogIn, Settings2 } from 'lucide-react';
import { LotusSeal } from '@components/brand/lotus-seal';
import { authRepository } from '@features/auth/auth-repository';
import { isLibraryAdmin } from '@features/library/library-repository';

type LibraryViewer = 'guest' | 'signed-in' | 'library-admin';

/** Who is browsing decides the header actions; visitors only ever see the login link. */
function useLibraryViewer(): LibraryViewer {
  const [viewer, setViewer] = useState<LibraryViewer>('guest');
  useEffect(() => {
    let active = true;
    async function resolve(signedIn: boolean) {
      if (!signedIn) { if (active) setViewer('guest'); return; }
      if (active) setViewer('signed-in');
      try {
        const allowed = await isLibraryAdmin();
        if (active) setViewer(allowed ? 'library-admin' : 'signed-in');
      } catch {
        // Keep the signed-in actions when the capability check fails; management stays gated server-side.
      }
    }
    void authRepository.getSession().then((session) => resolve(!!session)).catch(() => undefined);
    const unsubscribe = authRepository.subscribeToSession((session) => {
      // Defer the RPC so it does not run inside the auth state callback.
      window.setTimeout(() => { void resolve(!!session); }, 0);
    });
    const onRevoked = () => { if (active) setViewer('signed-in'); };
    window.addEventListener('ss-lotus:library-admin-revoked', onRevoked);
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener('ss-lotus:library-admin-revoked', onRevoked);
    };
  }, []);
  return viewer;
}

/** Brand header for the library; management is a sub-page that only library admins can reach. */
export function PublicLibraryHeader() {
  const pathname = usePathname();
  const viewer = useLibraryViewer();
  const managing = pathname === '/thu-vien/quan-ly';

  return (
    <header className="public-library-header">
      <Link className="public-library-brand" href="/thu-vien">
        <LotusSeal className="public-library-seal" />
        <span><strong>SS Lotus</strong><small>Thư viện Phật học</small></span>
      </Link>
      <nav className="public-library-nav" aria-label="Thư viện">
        <Link href="/thu-vien" aria-current={managing ? undefined : 'page'}>Tài liệu</Link>
      </nav>
      <div className="public-library-actions">
        {viewer === 'library-admin' && <Link className="public-library-action" href="/thu-vien/quan-ly" aria-current={managing ? 'page' : undefined}><Settings2 aria-hidden="true" /> Quản lý thư viện</Link>}
        {viewer === 'guest'
          ? <Link className="public-library-action" href="/login"><LogIn aria-hidden="true" /> Đăng nhập quản trị</Link>
          : <Link className="public-library-action" href="/households"><LayoutDashboard aria-hidden="true" /> Vào trang quản trị</Link>}
      </div>
    </header>
  );
}
