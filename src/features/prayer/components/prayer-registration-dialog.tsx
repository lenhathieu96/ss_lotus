'use client';

import { FormEvent, useState } from 'react';
import { LunarDatePicker } from '@features/calendar/components/lunar-date-picker';
import { toSolarDateString, getVietnamToday, formatLunarDayMonth, type LunarDayMonth } from '@features/calendar/lunar-date-domain';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import type { MemorialOffering } from '@features/households/household-repository';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { toDisplayName } from '@lib/utils';
import { MemorialPdfDialog } from './memorial-pdf-dialog';

type MemorialSubject = Readonly<{ fullName: string; code: string; dharmaName?: string | null; dateOfDeath?: LunarDayMonth; createdBy?: string | null; address?: string }>;

/** Facts that tell similarly named Hương linh apart; empty values are skipped. */
function memorialDetails(person: MemorialSubject): Array<{ label: string; value: string }> {
  const details = [
    { label: 'Mã số', value: person.code },
    { label: 'Pháp danh', value: person.dharmaName ? toDisplayName(person.dharmaName) : '' },
    { label: 'Ngày mất', value: person.dateOfDeath ? formatLunarDayMonth(person.dateOfDeath) : '' },
    { label: 'Người đăng ký', value: person.createdBy ? toDisplayName(person.createdBy) : '' },
  ];
  return details.filter((detail) => detail.value);
}

export function PrayerRegistrationDialog({ title, person, onClose, onSubmit }: { title: string; person?: MemorialSubject; onClose: () => void; onSubmit: (solarDate: string, offering: MemorialOffering) => Promise<void> }) {
  const [date, setDate] = useState(toSolarDateString(getVietnamToday()));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [offering, setOffering] = useState<MemorialOffering>({ relation: 'registrant', name: '', address: person?.address ?? '' });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!offering.name.trim()) { setError('Vui lòng nhập tên người cúng.'); return; }
    const normalizedOffering = { ...offering, name: offering.name.trim(), address: offering.address.trim() };
    setError(''); setSaving(true);
    try { await onSubmit(date, normalizedOffering); setOffering(normalizedOffering); if (person) setShowPdf(true); else onClose(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể lưu đăng ký.'); }
    finally { setSaving(false); }
  }
  if (showPdf && person) return <MemorialPdfDialog person={person} offering={offering} onClose={onClose} />;
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}><DialogContent className="prayer-dialog" showCloseButton={false}><DialogHeader><DialogTitle className="prayer-dialog-title">{title}</DialogTitle></DialogHeader><form onSubmit={(event) => void submit(event)}>
    <div className="prayer-dialog-body">
    {person && <dl className="prayer-subject">{memorialDetails(person).map((detail) => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>}
    <Label className="form-field">Người cúng<select value={offering.relation} onChange={(event) => setOffering({ ...offering, relation: event.target.value as MemorialOffering['relation'] })}><option value="registrant">Người đăng ký</option><option value="father">Cha</option><option value="mother">Mẹ</option></select></Label>
    <Label className="form-field">Tên người cúng<Input required value={offering.name} onChange={(event) => setOffering({ ...offering, name: event.target.value })} /></Label>
    <Label className="form-field">Địa chỉ (không bắt buộc)<Input value={offering.address} onChange={(event) => setOffering({ ...offering, address: event.target.value })} /></Label>
    <LunarDatePicker label="Ngày lễ (âm lịch)" value={date} minDate={getVietnamToday()} onChange={setDate} required />
    {error && <p role="alert" className="notice">{error}</p>}
    </div>
    <DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={onClose}>Hủy</Button><Button type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Xác nhận đăng ký'}</Button></DialogFooter>
  </form></DialogContent></Dialog>;
}
