'use client';

import { useState } from 'react';
import { Button } from '@components/ui/button';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import type { Family, MemberDraft } from '../household-repository';
import { MemberRowsEditor, initialMemberRows } from './member-rows-editor';

export type FamilyOperation = 'add-family' | 'add-member' | 'move' | 'split' | 'merge' | 'archive';
export interface FamilyOperationValues { address: string; members: MemberDraft[]; sourceId: string; targetId: string }
const titles: Record<FamilyOperation, string> = { 'add-family': 'Thêm gia đình', 'add-member': 'Thêm thành viên', move: 'Chuyển thành viên', split: 'Tách gia đình', merge: 'Gộp gia đình', archive: 'Lưu trữ thành viên' };

/** Collect only the fields needed by the operation chosen in the floating dock. */
export function FamilyOperationDialog({ operation, families, selectedIds, targetFamilyId, saving, onClose, onSubmit }: {
  operation: FamilyOperation; families: Family[]; selectedIds: string[]; targetFamilyId?: string; saving: boolean;
  onClose: () => void; onSubmit: (values: FamilyOperationValues) => void;
}) {
  const selectedSource = families.find((family) => family.members.some((member) => selectedIds.includes(member.id)));
  const [sourceId, setSourceId] = useState(selectedSource?.id ?? families[0]?.id ?? '');
  const [targetId, setTargetId] = useState(operation === 'add-member' ? targetFamilyId ?? selectedSource?.id ?? families.at(-1)?.id ?? '' : '');
  const [address, setAddress] = useState('');
  const [rows, setRows] = useState<MemberDraft[]>(initialMemberRows);
  const namedRows = rows.filter((row) => row.name.trim());
  const hasOrphanDharmaName = rows.some((row) => row.dharmaName.trim() && !row.name.trim());
  const targetFamily = families.find((family) => family.id === targetId);
  const targets = families.filter((family) => operation !== 'merge' || family.id !== sourceId);
  const canSubmit = operation === 'add-family' ? Boolean(address.trim())
    : operation === 'add-member' ? Boolean(targetId && namedRows.length > 0 && !hasOrphanDharmaName)
    : operation === 'split' ? selectedIds.length === 1 && Boolean(address.trim()) && (selectedSource?.members.length ?? 0) > 1
    : operation === 'merge' ? Boolean(sourceId && targetId && sourceId !== targetId)
    : operation === 'move' ? selectedIds.length > 0 && Boolean(targetId) && families.some((family) => family.id !== targetId && family.members.some((member) => selectedIds.includes(member.id)))
    : selectedIds.length > 0;
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}><DialogContent className="family-operation-dialog" showCloseButton={!saving} aria-describedby={undefined}>
    <DialogHeader><DialogTitle className="family-operation-title">{operation === 'add-member' && targetFamily ? <>{titles[operation]} cho gia đình <span className="family-operation-family" title={targetFamily.address}>{targetFamily.address}</span></> : titles[operation]}</DialogTitle></DialogHeader>
    <form className="family-operation-form" onSubmit={(event) => { event.preventDefault(); if (canSubmit && !saving) onSubmit({ address, members: namedRows, sourceId, targetId }); }}>
      <div className="family-operation-body">
      <fieldset disabled={saving} className="family-operation-fields">
        {(operation === 'add-family' || operation === 'split') && <Label>Địa chỉ gia đình mới<Input required value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Ví dụ: 12 Lê Lợi" /></Label>}
        {operation === 'add-member' && <MemberRowsEditor rows={rows} onChange={setRows} />}
        {operation === 'merge' && <Label>Gia đình nguồn để gộp<select value={sourceId} onChange={(event) => { setSourceId(event.target.value); setTargetId(''); }}>{families.map((family) => <option key={family.id} value={family.id}>{family.address}</option>)}</select></Label>}
        {['move', 'merge'].includes(operation) && <Label>{operation === 'merge' ? 'Gia đình đích để gộp' : 'Gia đình nhận thành viên'}<select required value={targetId} onChange={(event) => setTargetId(event.target.value)}><option value="">Chọn gia đình</option>{targets.map((family) => <option key={family.id} value={family.id}>{family.address}{!family.members.length ? ' · Đang trống' : ''}</option>)}</select></Label>}
        {['move', 'split', 'archive'].includes(operation) && <ul className="family-operation-selection">{families.flatMap((family) => family.members).filter((member) => selectedIds.includes(member.id)).map((member) => <li key={member.id}>{member.fullName}</li>)}</ul>}
      </fieldset>
      </div>
      <DialogFooter><Button type="button" variant="secondary" disabled={saving} onClick={onClose}>Hủy</Button><Button type="submit" disabled={saving || !canSubmit}>{operation === 'add-member' && namedRows.length > 1 ? `Thêm ${namedRows.length} thành viên` : 'Xác nhận'}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}
