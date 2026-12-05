'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@components/ui/button';
import { Checkbox } from '@components/ui/checkbox';
import { Label } from '@components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui/table';
import { AccountCreateDialog } from './account-create-dialog';
import { AccountEditDialog } from './account-edit-dialog';
import type { ManagedAccount, ManagedPagoda } from '../settings-repository';

type Editing = Readonly<{ kind: 'edit'; account: ManagedAccount }> | { kind: 'create' } | null;
type Report = (message: string, tone?: 'success' | 'error') => void;

function formatDate(value: string | null): string {
  if (!value) return 'Chưa đăng nhập';
  return new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

export function AccountManagementPanel({ accounts, pagodas, currentUserId, onChanged, report }: Readonly<{
  accounts: readonly ManagedAccount[];
  pagodas: readonly ManagedPagoda[];
  currentUserId: string;
  /** Reloads the lists after a change. */
  onChanged: () => Promise<void>;
  report: Report;
}>) {
  const [editing, setEditing] = useState<Editing>(null);
  const [adminsOnly, setAdminsOnly] = useState(false);
  const pagodaNames = new Map(pagodas.map((pagoda) => [pagoda.id, pagoda.name]));
  const visible = adminsOnly ? accounts.filter((account) => account.isAdmin) : accounts;

  function finished(message: string, warning = false) {
    setEditing(null);
    report(message, warning ? 'error' : 'success');
    void onChanged();
  }

  return <section aria-labelledby="settings-accounts-title" className="settings-section">
    <div className="settings-section-heading">
      <div><h2 id="settings-accounts-title">Tài khoản</h2><p>Người dùng đăng nhập bằng tên và mật khẩu do quản trị viên cấp.</p></div>
      <Button type="button" onClick={() => setEditing({ kind: 'create' })}><Plus aria-hidden="true" /> Thêm tài khoản</Button>
    </div>
    <Label className="settings-filter"><Checkbox checked={adminsOnly} onCheckedChange={(checked) => setAdminsOnly(checked === true)} /> Chỉ quản trị viên</Label>
    {visible.length === 0 ? <p className="empty-panel" role="status">Không có tài khoản nào.</p> : <div className="settings-table-wrap"><Table>
      <TableHeader><TableRow><TableHead>Tài khoản</TableHead><TableHead>Chùa</TableHead><TableHead>Đăng nhập gần nhất</TableHead><TableHead className="settings-actions-head">Thao tác</TableHead></TableRow></TableHeader>
      <TableBody>{visible.map((account) => {
        const isSelf = account.userId === currentUserId;
        const names = account.pagodaIds.map((id) => pagodaNames.get(id)).filter(Boolean);
        return <TableRow key={account.userId}>
          <TableCell><span className="settings-account-name">{account.username}</span>
            {isSelf && <span className="settings-badge">Bạn</span>}
            {account.isAdmin && <span className="settings-badge settings-badge-accent">Quản trị viên</span>}
            {account.isLocked && <span className="settings-badge settings-badge-danger">Đã khoá</span>}
          </TableCell>
          <TableCell>{account.isAdmin ? 'Tất cả chùa' : names.length ? names.join(', ') : 'Chưa gán chùa'}</TableCell>
          <TableCell>{formatDate(account.lastSignInAt)}</TableCell>
          <TableCell><div className="settings-row-actions">
            <Button variant="catalog" size="sm" onClick={() => setEditing({ kind: 'edit', account })}>Chỉnh sửa</Button>
          </div></TableCell>
        </TableRow>;
      })}</TableBody>
    </Table></div>}
    {editing?.kind === 'create' && <AccountCreateDialog pagodas={pagodas} onClose={() => setEditing(null)} onDone={finished} />}
    {editing?.kind === 'edit' && <AccountEditDialog account={editing.account} pagodas={pagodas} isSelf={editing.account.userId === currentUserId} onClose={() => setEditing(null)} onDone={finished} />}
  </section>;
}
