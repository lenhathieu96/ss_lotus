import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PublicLibraryLayout } from './public-library-layout';

describe('PublicLibraryLayout', () => {
  it('shows the brand header and a login link without any admin navigation', () => {
    render(<PublicLibraryLayout><p>Library content</p></PublicLibraryLayout>);

    const header = within(screen.getByRole('banner'));
    expect(header.getByText('SS Lotus')).toBeVisible();
    expect(header.getByText('Thư viện Phật học')).toBeVisible();
    expect(header.getByRole('link', { name: 'Đăng nhập quản trị' })).toHaveAttribute('href', '/login');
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
});
