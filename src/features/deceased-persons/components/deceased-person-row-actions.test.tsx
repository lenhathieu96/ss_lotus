import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DeceasedPersonRowActions } from './deceased-person-row-actions';

describe('DeceasedPersonRowActions', () => {
  it('opens from the keyboard and on hover, closes after leaving, and runs the chosen action', async () => {
    const user = userEvent.setup();
    const handlers = { onRegisterPrayer: vi.fn(), onLinkHousehold: vi.fn() };
    render(<DeceasedPersonRowActions personName="Hương Linh A" {...handlers} />);
    const trigger = screen.getByRole('button', { name: 'Thao tác cho Hương Linh A' });

    trigger.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menuitem', { name: 'Đăng ký Cầu siêu' })).toBeVisible();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument());

    await user.hover(trigger);
    const item = await screen.findByRole('menuitem', { name: 'Liên kết hộ' });
    await user.hover(item);
    expect(screen.getByRole('menuitem', { name: 'Đăng ký Cầu siêu' })).toBeVisible();
    await user.unhover(item);
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument());

    await user.hover(trigger);
    await user.click(await screen.findByRole('menuitem', { name: 'Liên kết hộ' }));
    expect(handlers.onLinkHousehold).toHaveBeenCalledOnce();
    expect(handlers.onRegisterPrayer).not.toHaveBeenCalled();
  });
});
