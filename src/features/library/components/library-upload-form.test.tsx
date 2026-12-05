import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LibraryUploadForm } from './library-upload-form';

describe('LibraryUploadForm', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens the PDF picker from a clearly labeled button', async () => {
    const user = userEvent.setup();
    const pickerClick = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    render(<LibraryUploadForm open categories={[]} onClose={vi.fn()} onComplete={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Chọn tệp PDF' }));

    expect(pickerClick).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('Chọn tệp PDF')).toHaveAttribute('type', 'file');
  });

  it('selects the first category when categories arrive after the form mounts', async () => {
    const { rerender } = render(<LibraryUploadForm open categories={[]} onClose={vi.fn()} onComplete={vi.fn()} />);
    rerender(<LibraryUploadForm open categories={[{ id: 'history', name: 'Sử học', position: 0 }]} onClose={vi.fn()} onComplete={vi.fn()} />);

    await waitFor(() => expect(screen.getByRole('combobox')).toHaveValue('history'));
  });

  function pdfFile(name: string) {
    return new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], name, { type: 'application/pdf' });
  }

  it('updates the suggested title when another file is chosen but keeps a title the person typed', async () => {
    const user = userEvent.setup();
    render(<LibraryUploadForm open categories={[{ id: 'history', name: 'Sử học', position: 0 }]} onClose={vi.fn()} onComplete={vi.fn()} />);
    const picker = screen.getByLabelText('Chọn tệp PDF');
    const title = screen.getByRole('textbox', { name: 'Tên tài liệu' });

    await user.upload(picker, pdfFile('bang-luong-expense.pdf'));
    expect(title).toHaveValue('bang luong expense');
    await user.upload(picker, pdfFile('Ban-dich-cua-Bo-de-luu-chi.pdf'));
    expect(title).toHaveValue('Ban dich cua Bo de luu chi');

    await user.clear(title);
    await user.type(title, 'Tên tôi đặt');
    await user.upload(picker, pdfFile('mot-tep-khac.pdf'));
    expect(title).toHaveValue('Tên tôi đặt');
  });
});
