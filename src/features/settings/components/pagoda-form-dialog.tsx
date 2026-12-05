'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { createPagoda, renamePagoda, slugFromName, validatePagodaSlug, type ManagedPagoda } from '../settings-repository';

/** Creates a pagoda, or renames one. The slug is fixed after creation. */
export function PagodaFormDialog({ pagoda, onClose, onDone }: Readonly<{
  /** Present when renaming. */
  pagoda: ManagedPagoda | null;
  onClose: () => void;
  onDone: (message: string) => void;
}>) {
  const [name, setName] = useState(pagoda?.name ?? '');
  const [slug, setSlug] = useState(pagoda?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function changeName(value: string) {
    setName(value);
    if (!pagoda && !slugEdited) setSlug(slugFromName(value));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) { setError('Hãy nhập tên chùa.'); return; }
    const slugProblem = pagoda ? null : validatePagodaSlug(slug);
    if (slugProblem) { setError(slugProblem); return; }
    setBusy(true);
    setError('');
    try {
      if (pagoda) await renamePagoda(pagoda.id, name);
      else await createPagoda({ slug, name });
      onDone(pagoda ? `Đã đổi tên chùa thành “${name.trim()}”.` : `Đã thêm chùa “${name.trim()}”.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể lưu chùa.');
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent aria-describedby="pagoda-form-description">
      <DialogHeader>
        <DialogTitle>{pagoda ? 'Đổi tên chùa' : 'Thêm chùa'}</DialogTitle>
        <DialogDescription id="pagoda-form-description">{pagoda ? 'Mã chùa không thay đổi sau khi tạo.' : 'Mã chùa dùng để nhận diện chùa và không thể đổi sau khi tạo.'}</DialogDescription>
      </DialogHeader>
      <form className="settings-form" onSubmit={(event) => void submit(event)} aria-busy={busy}>
        <Label className="form-field">Tên chùa<Input value={name} onChange={(event) => changeName(event.target.value)} autoFocus disabled={busy} required /></Label>
        <Label className="form-field">Mã chùa<Input value={slug} onChange={(event) => { setSlug(event.target.value); setSlugEdited(true); }} disabled={busy || pagoda !== null} placeholder="chua-hoa-sen" required /></Label>
        {error && <p role="alert" className="notice">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
