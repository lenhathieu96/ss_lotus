'use client';

import { Archive, ArrowRight, Split, X } from 'lucide-react';
import { Button } from '@components/ui/button';
import type { FamilyOperation } from './family-operation-dialog';

interface HouseholdSelectionBarProps {
  selectedCount: number;
  saving: boolean;
  canSplit: boolean;
  onOperation: (operation: FamilyOperation) => void;
  onClearSelection: () => void;
}

/** Appears only while members are selected; structure operations act on that selection. */
export function HouseholdSelectionBar({ selectedCount, saving, canSplit, onOperation, onClearSelection }: HouseholdSelectionBarProps) {
  if (selectedCount === 0) return null;
  return <div className="household-selection-bar" role="toolbar" aria-label="Thao tác với thành viên đã chọn" aria-busy={saving}>
    <strong aria-live="polite">Đã chọn {selectedCount} thành viên</strong>
    <Button type="button" variant="ghost" disabled={saving} onClick={() => onOperation('move')}><ArrowRight aria-hidden="true" /> Chuyển</Button>
    <Button type="button" variant="ghost" disabled={saving || !canSplit} title="Chọn đúng một thành viên trong gia đình có ít nhất hai người" onClick={() => onOperation('split')}><Split aria-hidden="true" /> Tách</Button>
    <Button type="button" variant="ghost" disabled={saving} onClick={() => onOperation('archive')}><Archive aria-hidden="true" /> Lưu trữ</Button>
    <span className="household-selection-divider" aria-hidden="true" />
    <Button type="button" variant="ghost" size="icon-sm" disabled={saving} onClick={onClearSelection} aria-label="Bỏ chọn"><X aria-hidden="true" /></Button>
  </div>;
}
