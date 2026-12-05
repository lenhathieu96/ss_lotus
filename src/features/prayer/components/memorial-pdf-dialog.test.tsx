import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemorialPdfDialog } from './memorial-pdf-dialog';

vi.mock('@react-pdf/renderer', () => ({
  pdf: () => ({ toBlob: async () => new Blob(['pdf'], { type: 'application/pdf' }) }),
}));
vi.mock('./memorial-pdf-document', () => ({ MemorialPdfDocument: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('prints the loaded PDF preview when requested', async () => {
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() });
  render(<MemorialPdfDialog person={{ fullName: 'Nguyễn Văn An' }} onClose={vi.fn()} />);

  const preview = await screen.findByTitle('Xem trước phiếu Cầu siêu') as HTMLIFrameElement;
  const button = screen.getByRole('button', { name: 'In phiếu' });
  expect(button).toBeDisabled();

  const print = vi.spyOn(preview.contentWindow!, 'print').mockImplementation(() => {});
  vi.spyOn(preview.contentWindow!, 'focus').mockImplementation(() => {});
  fireEvent.load(preview);
  fireEvent.click(button);
  expect(print).toHaveBeenCalledOnce();
});
