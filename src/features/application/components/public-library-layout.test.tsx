import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicLibraryLayout } from './public-library-layout';

const mocks = vi.hoisted(() => ({
  pathname: '/thu-vien',
  getSession: vi.fn(),
  isLibraryAdmin: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));
vi.mock('@features/auth/auth-repository', () => ({
  authRepository: { getSession: mocks.getSession, subscribeToSession: () => () => undefined },
}));
vi.mock('@features/library/library-repository', () => ({ isLibraryAdmin: mocks.isLibraryAdmin }));

describe('PublicLibraryLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pathname = '/thu-vien';
    mocks.getSession.mockResolvedValue(null);
    mocks.isLibraryAdmin.mockResolvedValue(false);
  });

  it('shows the brand header and a login link without any admin navigation', () => {
    render(<PublicLibraryLayout><p>Library content</p></PublicLibraryLayout>);

    const header = within(screen.getByRole('banner'));
    expect(header.getByText('SS Lotus')).toBeVisible();
    expect(header.getByText('Thư viện Phật học')).toBeVisible();
    expect(header.getByRole('link', { name: 'Đăng nhập quản trị' })).toHaveAttribute('href', '/login');
    expect(header.queryByRole('link', { name: 'Quản lý thư viện' })).not.toBeInTheDocument();
    for (const name of ['Cầu An', 'Hương linh', 'Cài đặt']) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByLabelText('Điều hướng chính')).not.toBeInTheDocument();
  });

  it('renders the page content in the main landmark target of the skip link', () => {
    render(<PublicLibraryLayout><p>Library content</p></PublicLibraryLayout>);

    expect(screen.getByRole('link', { name: 'Đến nội dung chính' })).toHaveAttribute('href', '#main-content');
    expect(document.getElementById('main-content')).toContainElement(screen.getByText('Library content'));
  });

  it('offers library management and the admin dashboard to a library admin', async () => {
    mocks.getSession.mockResolvedValue({ userId: 'admin-1' });
    mocks.isLibraryAdmin.mockResolvedValue(true);
    mocks.pathname = '/thu-vien/quan-ly';
    render(<PublicLibraryLayout><p>Library content</p></PublicLibraryLayout>);

    const header = within(screen.getByRole('banner'));
    const manage = await header.findByRole('link', { name: 'Quản lý thư viện' });
    expect(manage).toHaveAttribute('href', '/thu-vien/quan-ly');
    expect(manage).toHaveAttribute('aria-current', 'page');
    expect(header.getByRole('link', { name: 'Vào trang quản trị' })).toHaveAttribute('href', '/households');
    expect(header.queryByRole('link', { name: 'Đăng nhập quản trị' })).not.toBeInTheDocument();
  });

  it('hides library management from signed-in staff without library rights', async () => {
    mocks.getSession.mockResolvedValue({ userId: 'staff-1' });
    render(<PublicLibraryLayout><p>Library content</p></PublicLibraryLayout>);

    const header = within(screen.getByRole('banner'));
    expect(await header.findByRole('link', { name: 'Vào trang quản trị' })).toBeVisible();
    expect(header.queryByRole('link', { name: 'Quản lý thư viện' })).not.toBeInTheDocument();
  });
});
