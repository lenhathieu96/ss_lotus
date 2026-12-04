'use client';

import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@components/ui/button';
import { Input } from '@components/ui/input';
import { parseMemberLines, type MemberDraft } from '../household-repository';

interface MemberRowsEditorProps {
  rows: MemberDraft[];
  onChange: (rows: MemberDraft[]) => void;
}

const MIN_ROWS = 5;
const emptyRow = (): MemberDraft => ({ name: '', dharmaName: '' });
const isBlank = (row: MemberDraft) => !row.name.trim() && !row.dharmaName.trim();

/** Rows shown when the editor opens, so entering a whole family is the default. */
export const initialMemberRows = (): MemberDraft[] => Array.from({ length: MIN_ROWS }, emptyRow);

/**
 * Bulk member entry: one row per person. Enter moves to the next field and adds a row
 * after the last one, and typing in the last row opens another; pasting several lines (for example from a spreadsheet) fills rows.
 */
export function MemberRowsEditor({ rows, onChange }: MemberRowsEditorProps) {
  const container = useRef<HTMLDivElement>(null);

  function focusField(rowIndex: number, field: 'name' | 'dharma') {
    window.setTimeout(() => {
      container.current?.querySelector<HTMLInputElement>(`[data-row="${rowIndex}"][data-field="${field}"]`)?.focus();
    }, 0);
  }
  function update(index: number, patch: Partial<MemberDraft>) {
    const next = rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row);
    // Typing in the last row opens another one, so there is always a blank row to continue in.
    const last = next[next.length - 1];
    onChange(last.name.trim() || last.dharmaName.trim() ? [...next, emptyRow()] : next);
  }
  function addRow(afterIndex = rows.length - 1) {
    const next = [...rows.slice(0, afterIndex + 1), emptyRow(), ...rows.slice(afterIndex + 1)];
    onChange(next);
    focusField(afterIndex + 1, 'name');
  }
  function removeRow(index: number) {
    if (rows.length === 1) return;
    onChange(rows.filter((_, rowIndex) => rowIndex !== index));
    focusField(Math.max(0, index - 1), 'name');
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number, field: 'name' | 'dharma') {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (field === 'name') {
      focusField(index, 'dharma');
      return;
    }
    if (index === rows.length - 1) addRow(index);
    else focusField(index + 1, 'name');
  }
  function onPaste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const pasted = parseMemberLines(event.clipboardData.getData('text'));
    if (pasted.length < 2) return;
    event.preventDefault();
    const current = rows[index];
    const replaceCurrent = !current.name.trim() && !current.dharmaName.trim();
    const before = rows.slice(0, replaceCurrent ? index : index + 1);
    const after = rows.slice(index + 1);
    const composed = [...before, ...pasted, ...after];
    // Pasting into blank rows should not leave a long tail of extra blank rows behind.
    while (composed.length > MIN_ROWS && isBlank(composed[composed.length - 1]) && isBlank(composed[composed.length - 2])) composed.pop();
    onChange(composed);
    focusField(before.length + pasted.length - 1, 'dharma');
  }

  return (
    <div className="member-rows" ref={container}>
      <div className="member-rows-head" aria-hidden="true"><span /><span>Họ và tên</span><span>Pháp danh</span><span /></div>
      {rows.map((row, index) => (
        <div className="member-row-fields" key={index}>
          <span className="member-row-index" aria-hidden="true">{index + 1}</span>
          <Input data-row={index} data-field="name" aria-label={`Họ và tên (dòng ${index + 1})`} value={row.name} placeholder="Họ và tên" autoComplete="off" onChange={(event) => update(index, { name: event.target.value })} onKeyDown={(event) => onKeyDown(event, index, 'name')} onPaste={(event) => onPaste(event, index)} />
          <Input data-row={index} data-field="dharma" aria-label={`Pháp danh (dòng ${index + 1})`} value={row.dharmaName} placeholder="Nếu có" autoComplete="off" onChange={(event) => update(index, { dharmaName: event.target.value })} onKeyDown={(event) => onKeyDown(event, index, 'dharma')} />
          <Button type="button" variant="ghost" size="icon" aria-label={`Xóa dòng ${index + 1}`} disabled={rows.length === 1} onClick={() => removeRow(index)}><X aria-hidden="true" /></Button>
        </div>
      ))}
      <div className="member-rows-footer">
        <Button type="button" variant="secondary" onClick={() => addRow()}><Plus aria-hidden="true" /> Thêm dòng</Button>
        <small>Enter để sang dòng mới. Dán nhiều dòng (họ tên, pháp danh) từ bảng tính để điền nhanh.</small>
      </div>
    </div>
  );
}
