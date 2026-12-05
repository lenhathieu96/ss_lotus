import { useState } from 'react';
import { Button } from '@components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@components/ui/alert-dialog';
import type { MemorialOffering } from '@features/households/household-repository';
import { MemorialPdfDialog, type MemorialPrintPerson } from './memorial-pdf-dialog';
import { formatSolarAsLunar, getVietnamToday, toSolarDateString } from '@features/calendar/lunar-date-domain';

/**
 * Cầu siêu dates of one Hương linh. Dates from today onward can be cancelled after a confirmation;
 * past dates stay as history.
 */
export function MemorialHistoryList({ personName, person, history, onCancel }: Readonly<{
  personName: string;
  person?: MemorialPrintPerson;
  history: ReadonlyArray<{ date: string; offering?: MemorialOffering | null }>;
  onCancel: (solarDate: string) => Promise<void>;
}>) {
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [printEntry, setPrintEntry] = useState<{ date: string; offering?: MemorialOffering | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const today = toSolarDateString(getVietnamToday());
  if (!history.length) return <small className="prayer-history-empty">Chưa có đăng ký</small>;

  async function confirmCancel() {
    if (!pendingDate) return;
    setBusy(true); setError('');
    try { await onCancel(pendingDate); setPendingDate(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể hủy lịch.'); setPendingDate(null); }
    finally { setBusy(false); }
  }

  return <>
    <ul className="prayer-history">
      {history.map((entry, index) => <li key={`${entry.date}-${index}`}>
        <span>{formatSolarAsLunar(entry.date)}</span>
        {person && <Button type="button" variant="ghost" size="sm" aria-label={`In phiếu Cầu siêu ${formatSolarAsLunar(entry.date)} của ${personName}`} onClick={() => setPrintEntry(entry)}>In phiếu</Button>}
        {entry.date >= today && <Button type="button" variant="ghost" size="sm" className="prayer-history-cancel" aria-label={`Hủy lịch Cầu siêu ${formatSolarAsLunar(entry.date)} của ${personName}`} onClick={() => setPendingDate(entry.date)}>Hủy lịch</Button>}
      </li>)}
    </ul>
    {printEntry && person && <MemorialPdfDialog person={person} offering={printEntry.offering} onClose={() => setPrintEntry(null)} />}
    {error && <small role="alert" className="prayer-history-error">{error}</small>}
    <AlertDialog open={pendingDate !== null} onOpenChange={(open) => { if (!open && !busy) setPendingDate(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hủy lịch Cầu siêu</AlertDialogTitle>
          <AlertDialogDescription>{pendingDate ? `Hủy lịch Cầu siêu ngày ${formatSolarAsLunar(pendingDate)} của ${personName}? Chỗ đăng ký sẽ được trả lại.` : ''}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Giữ lịch</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void confirmCancel(); }}>{busy ? 'Đang hủy…' : 'Hủy lịch'}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
