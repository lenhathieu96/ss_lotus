'use client';

import { useEffect, useRef, useState } from 'react';
import type { MemorialOffering } from '@features/households/household-repository';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { formatLunarDayMonth, type LunarDayMonth } from '@features/calendar/lunar-date-domain';

export type MemorialPrintPerson = {
  fullName: string;
  dharmaName?: string | null;
  dateOfDeath?: LunarDayMonth;
};

export function MemorialPdfDialog({ person, offering, onClose }: { person: MemorialPrintPerson; offering?: MemorialOffering | null; onClose: () => void }) {
  const previewRef = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    async function createPdf() {
      try {
        const [{ pdf }, { MemorialPdfDocument }] = await Promise.all([
          import('@react-pdf/renderer'),
          import('./memorial-pdf-document'),
        ]);
        const blob = await pdf(<MemorialPdfDocument person={person} offering={offering} />).toBlob();
        objectUrl = URL.createObjectURL(blob);
        if (active) setUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      } catch {
        if (active) setError('Không thể tạo PDF. Vui lòng đóng và thử lại từ lịch sử Cầu siêu.');
      }
    }
    void createPdf();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [person, offering]);

  function printPdf() {
    const preview = previewRef.current?.contentWindow;
    if (!preview) return;
    preview.focus();
    preview.print();
  }

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="memorial-pdf-dialog" showCloseButton={false}>
      <DialogHeader><DialogTitle>Xem trước phiếu Cầu siêu</DialogTitle></DialogHeader>
      <div className="memorial-pdf-body">
        {error && <p role="alert">{error}</p>}
        {!url && !error && <p role="status">Đang tạo PDF…</p>}
        {url && <iframe ref={previewRef} title="Xem trước phiếu Cầu siêu" src={url} onLoad={() => setPreviewReady(true)} />}
        {url && <p className="memorial-pdf-summary">{person.fullName}{person.dharmaName ? ` · Pháp danh: ${person.dharmaName}` : ''}{person.dateOfDeath ? ` · Ngày mất: ${formatLunarDayMonth(person.dateOfDeath)} ÂL` : ''}</p>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Đóng</Button>
        {url && <Button type="button" disabled={!previewReady} onClick={printPdf}>In phiếu</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
