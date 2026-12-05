import { LibraryAdminGate } from '../components/library-admin-gate';
import { LibraryAdminPage } from './library-admin-page';
import { loadServerAuthBootstrap } from '@features/auth/server-auth-bootstrap';
import { redirect } from 'next/navigation';

/** Server entry for `/thu-vien/quan-ly`: sign-in redirect plus the library-admin gate. */
export default async function LibraryAdminRoute() {
  const bootstrap = await loadServerAuthBootstrap();
  if (bootstrap.kind === 'unauthenticated') redirect('/login?returnTo=/thu-vien/quan-ly');
  const allowed = bootstrap.kind === 'ready' && bootstrap.isLibraryAdmin;
  return <LibraryAdminGate initialAllowed={allowed}><LibraryAdminPage /></LibraryAdminGate>;
}
