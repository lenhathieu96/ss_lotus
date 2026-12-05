'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui/table';
import { PagodaFormDialog } from './pagoda-form-dialog';
import { SettingsConfirmDialog, type ConfirmRequest } from './settings-confirm-dialog';
import { setPagodaArchived, type ManagedPagoda } from '../settings-repository';

type Report = (message: string, tone?: 'success' | 'error') => void;
type Editing = Readonly<{ pagoda: ManagedPagoda | null }> | null;

export function PagodaManagementPanel({ pagodas, onChanged, report }: Readonly<{
  pagodas: readonly ManagedPagoda[];
  onChanged: () => Promise<void>;
  report: Report;
}>) {
  const [editing, setEditing] = useState<Editing>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>, success: string) {
    setBusy(true);
    try {
      await work();
      report(success);
      await onChanged();
    } catch (cause) {
      report(cause instanceof Error ? cause.message : 'Không thể lưu thay đổi.', 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  function toggleArchived(pagoda: ManagedPagoda) {
    if (pagoda.archivedAt) {
      void run(() => setPagodaArchived(pagoda.id, false), `Đã hiện lại chùa “${pagoda.name}”.`);
      return;
    }
    setConfirm({
      title: `Ẩn chùa “${pagoda.name}”?`,
      description: 'Người dùng thường không còn thấy chùa này. Dữ liệu được giữ nguyên và quản trị viên có thể hiện lại bất cứ lúc nào.',
      confirmLabel: 'Ẩn chùa',
      run: () => setPagodaArchived(pagoda.id, true),
    });
  }

  return <section aria-labelledby="settings-pagodas-title" className="settings-section">
    <div className="settings-section-heading">
      <div><h2 id="settings-pagodas-title">Chùa</h2><p>Mỗi chùa có dữ liệu hộ gia đình và đăng ký riêng.</p></div>
      <Button type="button" onClick={() => setEditing({ pagoda: null })}><Plus aria-hidden="true" /> Thêm chùa</Button>
    </div>
    {pagodas.length === 0 ? <p className="empty-panel" role="status">Chưa có chùa nào.</p> : <div className="settings-table-wrap"><Table>
      <TableHeader><TableRow><TableHead>Tên chùa</TableHead><TableHead>Mã</TableHead><TableHead>Tài khoản</TableHead><TableHead>Trạng thái</TableHead><TableHead className="settings-actions-head">Thao tác</TableHead></TableRow></TableHeader>
      <TableBody>{pagodas.map((pagoda) => <TableRow key={pagoda.id}>
        <TableCell><span className="settings-account-name">{pagoda.name}</span></TableCell>
        <TableCell>{pagoda.slug}</TableCell>
        <TableCell>{pagoda.memberCount}</TableCell>
        <TableCell>{pagoda.archivedAt ? <span className="settings-badge settings-badge-danger">Đã ẩn</span> : <span className="settings-badge settings-badge-accent">Đang hoạt động</span>}</TableCell>
        <TableCell><div className="settings-row-actions">
          <Button variant="catalog" size="sm" disabled={busy} onClick={() => setEditing({ pagoda })}>Đổi tên</Button>
          <Button variant="catalog" size="sm" disabled={busy} onClick={() => toggleArchived(pagoda)}>{pagoda.archivedAt ? 'Hiện lại' : 'Ẩn'}</Button>
        </div></TableCell>
      </TableRow>)}</TableBody>
    </Table></div>}
    {editing && <PagodaFormDialog pagoda={editing.pagoda} onClose={() => setEditing(null)} onDone={(message) => { setEditing(null); report(message); void onChanged(); }} />}
    <SettingsConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={(request) => void run(request.run, 'Đã cập nhật chùa.')} />
  </section>;
}
