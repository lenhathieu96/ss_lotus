'use client';

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@components/ui/alert-dialog';

export type ConfirmRequest = Readonly<{ title: string; description: string; confirmLabel: string; run: () => Promise<void> }>;

/** One confirmation step for risky changes such as locking an account or granting admin. */
export function SettingsConfirmDialog({ request, busy, onCancel, onConfirm }: Readonly<{
  request: ConfirmRequest | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (request: ConfirmRequest) => void;
}>) {
  return <AlertDialog open={request !== null} onOpenChange={(open) => { if (!open && !busy) onCancel(); }}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{request?.title}</AlertDialogTitle>
        <AlertDialogDescription>{request?.description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>Huỷ</AlertDialogCancel>
        <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); if (request) onConfirm(request); }}>
          {busy ? 'Đang xử lý…' : request?.confirmLabel}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}
