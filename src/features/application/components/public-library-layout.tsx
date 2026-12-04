'use client';

import { PublicLibraryHeader } from './public-library-header';

export function PublicLibraryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="public-library-shell">
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <PublicLibraryHeader />
      <div id="main-content" className="public-library-content">{children}</div>
    </div>
  );
}
