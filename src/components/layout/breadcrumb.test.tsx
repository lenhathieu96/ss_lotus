import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Breadcrumb } from './breadcrumb';

describe('Breadcrumb', () => {
  it('links earlier items, marks the last item as the current page and keeps it inert', () => {
    render(<Breadcrumb items={[{ label: 'Cầu An', href: '/households' }, { label: 'Hộ #2' }]} />);

    expect(screen.getByRole('navigation', { name: 'Đường dẫn' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Cầu An' })).toHaveAttribute('href', '/households');
    expect(screen.getByText('Hộ #2')).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: 'Hộ #2' })).not.toBeInTheDocument();
  });

  it('runs an in-page action for an item without a link', async () => {
    const onSelect = vi.fn();
    render(<Breadcrumb items={[{ label: 'Cầu An', onSelect }, { label: 'Thêm hộ mới' }]} />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cầu An' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
