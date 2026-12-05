'use client';

import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { LotusSeal } from '@components/brand/lotus-seal';

/** Brand header for the public library; visitors never see the admin navigation. */
export function PublicLibraryHeader() {
  return (
    <header className="public-library-header">
      <Link className="public-library-brand" href="/thu-vien">
        <LotusSeal className="public-library-seal" />
        <span><strong>SS Lotus</strong><small>Thư viện Phật học</small></span>
      </Link>
      <nav className="public-library-nav" aria-label="Thư viện">
        <Link href="/thu-vien" aria-current="page">Tài liệu</Link>
      </nav>
      <Link className="public-library-login" href="/login"><LogIn aria-hidden="true" /> Đăng nhập quản trị</Link>
    </header>
  );
}
