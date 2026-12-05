'use client';

import { useState, type FormEvent } from 'react';
import { Checkbox } from '@components/ui/checkbox';
import { Label } from '@components/ui/label';
import { AccountDialogFrame, PagodaAccessField } from './account-dialog-frame';
import { PasswordField } from './password-field';
import { SettingsConfirmDialog, type ConfirmRequest } from './settings-confirm-dialog';
import {
  resetAccountPassword, setAccountAdmin, setAccountLocked, setAccountPagodas, validatePassword,
  type ManagedAccount, type ManagedPagoda,
} from '../settings-repository';

type Step = Readonly<{ label: string; run: () => Promise<void> }>;

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id) => right.includes(id));
}

/** One place to change an account: pagodas, password, administrator role and lock. */
export function AccountEditDialog({ account, pagodas, isSelf, onClose, onDone }: Readonly<{
  account: ManagedAccount;
  pagodas: readonly ManagedPagoda[];
  isSelf: boolean;
  onClose: () => void;
  /** Reloads the lists; `warning` is set when only part of the changes were saved. */
  onDone: (message: string, warning?: boolean) => void;
}>) {
  const [pagodaIds, setPagodaIds] = useState<string[]>([...account.pagodaIds]);
  const [password, setPassword] = useState('');
  const [isAdmin, setIsAdmin] = useState(account.isAdmin);
  const [isLocked, setIsLocked] = useState(account.isLocked);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const steps: Step[] = [];
  if (!sameIds(pagodaIds, account.pagodaIds)) steps.push({ label: 'chùa được gán', run: () => setAccountPagodas(account.userId, pagodaIds) });
  if (isAdmin !== account.isAdmin) steps.push({ label: 'quyền quản trị', run: () => setAccountAdmin(account.userId, isAdmin) });
  if (isLocked !== account.isLocked) steps.push({ label: isLocked ? 'khoá tài khoản' : 'mở khoá', run: () => setAccountLocked(account.userId, isLocked) });
  if (password) steps.push({ label: 'mật khẩu', run: () => resetAccountPassword(account.userId, password) });

  async function apply() {
    setBusy(true);
    setError('');
    const done: string[] = [];
    for (const step of steps) {
      try {
        await step.run();
        done.push(step.label);
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : 'Không thể lưu thay đổi.';
        if (done.length > 0) { onDone(`Đã lưu ${done.join(', ')} của “${account.username}” nhưng chưa lưu được ${step.label}: ${reason}`, true); return; }
        setError(reason);
        setBusy(false);
        setConfirm(null);
        return;
      }
    }
    onDone(`Đã cập nhật tài khoản “${account.username}”.`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || steps.length === 0) return;
    const problem = password ? validatePassword(password) : null;
    if (problem) { setError(problem); return; }
    const risks: string[] = [];
    if (isLocked && !account.isLocked) risks.push('khoá tài khoản: người này mất quyền truy cập ngay lập tức');
    if (isAdmin && !account.isAdmin) risks.push('cấp quyền quản trị: thấy mọi chùa và quản lý được tài khoản, chùa và thư viện');
    if (!isAdmin && account.isAdmin) risks.push('thu hồi quyền quản trị: chỉ còn thấy các chùa được gán');
    if (risks.length === 0) { void apply(); return; }
    setConfirm({ title: `Lưu thay đổi cho “${account.username}”?`, description: `Bao gồm ${risks.join('; ')}.`, confirmLabel: 'Lưu thay đổi', run: apply });
  }

  return <AccountDialogFrame title={`Chỉnh sửa “${account.username}”`} busy={busy} error={error} submitLabel="Lưu thay đổi" busyLabel="Đang lưu…" submitDisabled={steps.length === 0} onClose={onClose} onSubmit={submit}
    aside={<SettingsConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={(request) => void request.run()} />}>
    <PasswordField label="Mật khẩu mới" value={password} onChange={setPassword} disabled={busy} required={false} placeholder="Để trống nếu không đổi" />
    <div className="settings-toggles">
      <Label className="settings-check"><Checkbox checked={isAdmin} disabled={busy || isSelf} onCheckedChange={(checked) => setIsAdmin(checked === true)} /> <span>Quản trị viên</span></Label>
      <Label className="settings-check"><Checkbox checked={isLocked} disabled={busy || isSelf} onCheckedChange={(checked) => setIsLocked(checked === true)} /> <span>Khoá tài khoản</span></Label>
      {isSelf && <small className="settings-hint">Bạn không thể tự thay đổi quyền quản trị hoặc khoá chính mình.</small>}
    </div>
    <PagodaAccessField pagodas={pagodas} selectedIds={pagodaIds} disabled={busy} emptyLabel={isAdmin ? 'Tất cả chùa (quản trị viên)' : undefined} onChange={setPagodaIds} />
  </AccountDialogFrame>;
}
