'use client';

import type { ReactNode } from 'react';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@components/ui/dialog';

/** Dialog for one library management tool (categories, pending uploads) opened from the management page. */
export function LibraryToolDialog({ title, busy, onClose, children }: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent className="library-management-dialog" showCloseButton={false} aria-describedby={undefined}>
      <DialogHeader>
        <div className="library-management-heading"><div><DialogTitle>{title}</DialogTitle></div></div>
      </DialogHeader>
      <div className="library-management-body">{children}</div>
      <div className="library-management-footer"><Button variant="secondary" disabled={busy} onClick={onClose}>{busy ? 'Đang xử lý…' : 'Đóng'}</Button></div>
    </DialogContent>
  </Dialog>;
}
