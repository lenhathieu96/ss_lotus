'use client';

import type { FormEvent, ReactNode } from 'react';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { PagodaTagSelect } from './pagoda-tag-select';
import type { ManagedPagoda } from '../settings-repository';

/** Shared shell of the account dialogs: title, form body, inline error and the Huỷ / submit footer. */
export function AccountDialogFrame({ title, busy, error, submitLabel, busyLabel, submitDisabled, onClose, onSubmit, children, aside }: Readonly<{
  title: string;
  busy: boolean;
  error: string;
  submitLabel: string;
  busyLabel: string;
  submitDisabled?: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  children: ReactNode;
  /** Rendered inside the dialog after the form, for example a confirmation step. */
  aside?: ReactNode;
}>) {
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent className="account-dialog" aria-describedby={undefined}>
      <DialogHeader>
        <DialogTitle className="account-dialog-title">{title}</DialogTitle>
      </DialogHeader>
      <form className="settings-form" onSubmit={onSubmit} aria-busy={busy}>
        {children}
        {error && <p role="alert" className="notice">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={busy || submitDisabled}>{busy ? busyLabel : submitLabel}</Button>
        </DialogFooter>
      </form>
      {aside}
    </DialogContent>
  </Dialog>;
}

/** The pagodas an account may open, as removable tags with a dropdown to add more. */
export function PagodaAccessField({ pagodas, selectedIds, disabled, emptyLabel, onChange }: Readonly<{
  pagodas: readonly ManagedPagoda[];
  selectedIds: readonly string[];
  disabled?: boolean;
  emptyLabel?: string;
  onChange: (ids: string[]) => void;
}>) {
  return <div className="form-field"><span className="settings-field-label">Chùa được phép truy cập</span>
    <PagodaTagSelect pagodas={pagodas} selectedIds={selectedIds} disabled={disabled} emptyLabel={emptyLabel} onChange={onChange} />
  </div>;
}
