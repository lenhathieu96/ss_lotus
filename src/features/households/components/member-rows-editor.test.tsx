import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { MemberDraft } from '../household-repository';
import { MemberRowsEditor } from './member-rows-editor';

function Harness({ initial = [{ name: '', dharmaName: '' }] }: { initial?: MemberDraft[] }) {
  const [rows, setRows] = useState<MemberDraft[]>(initial);
  return <><MemberRowsEditor rows={rows} onChange={setRows} /><output data-testid="rows">{JSON.stringify(rows)}</output></>;
}
const rowsValue = () => JSON.parse(screen.getByTestId('rows').textContent ?? '[]') as MemberDraft[];

describe('MemberRowsEditor', () => {
  it('moves from the name to the dharma name with Enter, then opens a new row after the last one', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Họ và tên (dòng 1)'), 'Lê An{Enter}');
    expect(screen.getByLabelText('Pháp danh (dòng 1)')).toHaveFocus();
    await user.type(screen.getByLabelText('Pháp danh (dòng 1)'), 'Tịnh Tâm{Enter}');

    expect(await screen.findByLabelText('Họ và tên (dòng 2)')).toHaveFocus();
    expect(rowsValue()).toEqual([{ name: 'Lê An', dharmaName: 'Tịnh Tâm' }, { name: '', dharmaName: '' }]);
  });

  it('opens a new blank row as soon as the last row is typed in', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Họ và tên (dòng 1)'), 'L');

    expect(rowsValue()).toEqual([{ name: 'L', dharmaName: '' }, { name: '', dharmaName: '' }]);
    await user.type(screen.getByLabelText('Họ và tên (dòng 2)'), 'B');
    expect(rowsValue()).toHaveLength(3);
  });

  it('fills one row per pasted line, replacing an empty current row', () => {
    render(<Harness />);

    fireEvent.paste(screen.getByLabelText('Họ và tên (dòng 1)'), { clipboardData: { getData: () => 'Lê An\tTịnh Tâm\nLê Bình\nLê Cường, Diệu Hạnh' } });

    expect(rowsValue()).toEqual([
      { name: 'Lê An', dharmaName: 'Tịnh Tâm' },
      { name: 'Lê Bình', dharmaName: '' },
      { name: 'Lê Cường', dharmaName: 'Diệu Hạnh' },
    ]);
  });

  it('does not leave extra blank rows behind when pasting into the initial blank rows', () => {
    render(<Harness initial={Array.from({ length: 5 }, () => ({ name: '', dharmaName: '' }))} />);

    fireEvent.paste(screen.getByLabelText('Họ và tên (dòng 1)'), { clipboardData: { getData: () => 'Lê An\nLê Bình\nLê Cường\nLê Dung' } });

    const rows = rowsValue();
    expect(rows).toHaveLength(5);
    expect(rows.slice(0, 4).map((row) => row.name)).toEqual(['Lê An', 'Lê Bình', 'Lê Cường', 'Lê Dung']);
    expect(rows[4]).toEqual({ name: '', dharmaName: '' });
  });

  it('keeps a single pasted line as normal text entry', () => {
    render(<Harness />);

    fireEvent.paste(screen.getByLabelText('Họ và tên (dòng 1)'), { clipboardData: { getData: () => 'Lê An' } });

    expect(rowsValue()).toEqual([{ name: '', dharmaName: '' }]);
  });

  it('removes a row but never the last remaining one', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[{ name: 'Lê An', dharmaName: '' }, { name: 'Lê Bình', dharmaName: '' }]} />);

    await user.click(screen.getByRole('button', { name: 'Xóa dòng 1' }));

    expect(rowsValue()).toEqual([{ name: 'Lê Bình', dharmaName: '' }]);
    expect(screen.getByRole('button', { name: 'Xóa dòng 1' })).toBeDisabled();
  });
});
