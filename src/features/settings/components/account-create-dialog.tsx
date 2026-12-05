'use client';

import { useState, type FormEvent } from 'react';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { AccountDialogFrame, PagodaAccessField } from './account-dialog-frame';
import { PasswordField } from './password-field';
import { AccountCreatedWithoutPagodasError, MIN_PASSWORD_LENGTH, createAccount, validatePassword, validateUsername, type ManagedPagoda } from '../settings-repository';

/** Creates an account with an admin-chosen password and the pagodas it may open. */
export function AccountCreateDialog({ pagodas, onClose, onDone }: Readonly<{
  pagodas: readonly ManagedPagoda[];
  onClose: () => void;
  /** Called after the list should be reloaded; `warning` is set when only part of the work succeeded. */
  onDone: (message: string, warning?: boolean) => void;
}>) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pagodaIds, setPagodaIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const problem = validateUsername(username) ?? validatePassword(password);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError('');
    try {
      const created = await createAccount({ username, password, pagodaIds });
      onDone(`Đã tạo tài khoản “${created.username}”.`);
    } catch (cause) {
      if (cause instanceof AccountCreatedWithoutPagodasError) { onDone(cause.message, true); return; }
      setError(cause instanceof Error ? cause.message : 'Không thể tạo tài khoản.');
      setBusy(false);
    }
  }

  return <AccountDialogFrame title="Thêm tài khoản" busy={busy} error={error} submitLabel="Tạo tài khoản" busyLabel="Đang tạo…" onClose={onClose} onSubmit={(event) => void submit(event)}>
    <Label className="form-field">Tên tài khoản<Input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="off" autoFocus disabled={busy} required /></Label>
    <PasswordField label="Mật khẩu" value={password} onChange={setPassword} disabled={busy} placeholder={`Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`} />
    <PagodaAccessField pagodas={pagodas} selectedIds={pagodaIds} disabled={busy} onChange={setPagodaIds} />
  </AccountDialogFrame>;
}
