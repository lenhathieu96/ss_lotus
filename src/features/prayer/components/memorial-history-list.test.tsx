import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { getVietnamToday, toSolarDateString } from '@features/calendar/lunar-date-domain';
import { MemorialHistoryList } from './memorial-history-list';

function solarDateFromToday(offsetDays: number): string {
  const date = getVietnamToday();
  date.setDate(date.getDate() + offsetDays);
  return toSolarDateString(date);
}

describe('MemorialHistoryList', () => {
  it('offers cancellation only for upcoming dates and confirms before cancelling', async () => {
    const user = userEvent.setup();
    const upcoming = solarDateFromToday(3);
    const onCancel = vi.fn().mockResolvedValue(undefined);
    render(<MemorialHistoryList personName="Hương Linh A" history={[{ date: upcoming }, { date: solarDateFromToday(-3) }]} onCancel={onCancel} />);

    expect(screen.getAllByRole('button', { name: /Hủy lịch Cầu siêu/ })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Hủy lịch Cầu siêu/ }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(onCancel).not.toHaveBeenCalled();

    await user.click(dialog.getByRole('button', { name: 'Hủy lịch' }));
    await waitFor(() => expect(onCancel).toHaveBeenCalledWith(upcoming));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });

  it('keeps the registration and shows the reason when cancelling fails', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn().mockRejectedValue(new Error('Không tìm thấy lịch Cầu siêu để hủy.'));
    render(<MemorialHistoryList personName="Hương Linh A" history={[{ date: solarDateFromToday(1) }]} onCancel={onCancel} />);

    await user.click(screen.getByRole('button', { name: /Hủy lịch Cầu siêu/ }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Hủy lịch' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy lịch');
  });
});
