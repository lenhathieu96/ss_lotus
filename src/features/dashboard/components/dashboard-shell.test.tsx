import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardShell } from './dashboard-shell';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  subscribeToSession: vi.fn(),
  signOut: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  isLibraryAdmin: vi.fn(),
  selectPagoda: vi.fn(),
  pagodaAccess: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/households',
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock('@features/auth/auth-repository', () => ({ authRepository: {
  getSession: mocks.getSession,
  subscribeToSession: mocks.subscribeToSession,
  signOut: mocks.signOut,
} }));
vi.mock('@features/library/library-repository', () => ({ isLibraryAdmin: mocks.isLibraryAdmin }));
vi.mock('@features/pagodas/pagoda-access-context', () => ({ useOptionalPagodaAccess: () => mocks.pagodaAccess(), usePagodaAccess: () => mocks.pagodaAccess() }));
vi.mock('@features/auth/components/dashboard-access-context', () => ({ useDashboardAccess: () => ({ userId: 'admin-1', username: 'admin', isLibraryAdmin: false }) }));

describe('DashboardShell', () => {
  beforeEach(() => {
    const single = { id: 'p1', slug: 'tu-an', name: 'Chùa Từ Ân' };
    mocks.pagodaAccess.mockReturnValue({ activePagoda: single, pagodas: [single], selectPagoda: mocks.selectPagoda });
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ userId: 'admin-1' });
    mocks.subscribeToSession.mockReturnValue(() => undefined);
    mocks.signOut.mockResolvedValue(undefined);
    mocks.isLibraryAdmin.mockResolvedValue(false);
  });

  it('uses the auth repository to sign out and return to login', async () => {
    const user = userEvent.setup();
    render(<DashboardShell><p>Dashboard content</p></DashboardShell>);

    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledOnce());
    expect(mocks.replace).toHaveBeenCalledWith('/login');
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('collapses and expands the desktop navigation', async () => {
    const user = userEvent.setup();
    render(<DashboardShell><p>Dashboard content</p></DashboardShell>);

    await user.click(screen.getByRole('button', { name: 'Thu gọn điều hướng' }));
    expect(screen.getByRole('button', { name: 'Mở rộng điều hướng' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Mở rộng điều hướng' }));
    expect(screen.getByRole('button', { name: 'Thu gọn điều hướng' })).toBeVisible();
  });

  it('shows the active pagoda in the page header without a switcher for a single pagoda', () => {
    render(<DashboardShell><p>Dashboard content</p></DashboardShell>);
    const header = within(screen.getByRole('banner'));
    const primaryNavigation = within(screen.getByLabelText('Điều hướng chính'));

    expect(header.getByText('Chùa Từ Ân')).toBeVisible();
    expect(header.getByText('Chùa đang quản trị')).toBeVisible();
    expect(header.queryByRole('combobox', { name: 'Chùa đang quản trị' })).not.toBeInTheDocument();
    expect(primaryNavigation.queryByText('Chùa Từ Ân')).not.toBeInTheDocument();
    expect(primaryNavigation.getByText('admin')).toBeVisible();
    expect(primaryNavigation.getByText('Quản trị chùa', { selector: '.sidebar-account-text small' })).toBeVisible();
  });

  it('lets a member of several pagodas switch from the page header', async () => {
    const first = { id: 'p1', slug: 'tu-an', name: 'Chùa Từ Ân' };
    const second = { id: 'p2', slug: 'an-lac', name: 'Chùa An Lạc' };
    mocks.pagodaAccess.mockReturnValue({ activePagoda: first, pagodas: [first, second], selectPagoda: mocks.selectPagoda });
    const user = userEvent.setup();
    render(<DashboardShell><p>Dashboard content</p></DashboardShell>);

    const switcher = within(screen.getByRole('banner')).getByRole('combobox', { name: 'Chùa đang quản trị' });
    await user.selectOptions(switcher, 'p2');

    expect(mocks.selectPagoda).toHaveBeenCalledWith('p2');
  });

  it('groups navigation into ritual and general sections and marks the current page', () => {
    render(<DashboardShell><p>Dashboard content</p></DashboardShell>);
    const primaryNavigation = within(screen.getByLabelText('Điều hướng chính'));

    expect(primaryNavigation.getByText('Nghi lễ')).toBeVisible();
    expect(primaryNavigation.getByText('Chung')).toBeVisible();
    expect(primaryNavigation.getByRole('link', { name: 'Cầu An' })).toHaveAttribute('aria-current', 'page');
    expect(primaryNavigation.getByRole('link', { name: 'Hương linh' })).not.toHaveAttribute('aria-current');
  });
});
