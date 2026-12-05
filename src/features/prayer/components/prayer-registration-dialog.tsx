'use client';

import { FormEvent, useState } from 'react';
import { CeremonyPeriod } from '@features/households/household-repository';
import { LunarDatePicker } from '@features/calendar/components/lunar-date-picker';
import { toSolarDateString, getVietnamToday, formatLunarDayMonth, type LunarDayMonth } from '@features/calendar/lunar-date-domain';
import { ceremonyPeriodLabels } from '../prayer-repository';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { Label } from '@components/ui/label';
import { toDisplayName } from '@lib/utils';
import { RadioGroup, RadioGroupItem } from '@components/ui/radio-group';

type MemorialSubject = Readonly<{ code: string; dharmaName?: string | null; dateOfDeath?: LunarDayMonth; createdBy?: string | null }>;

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

export function PrayerRegistrationDialog({ title, person, onClose, onSubmit }: { title: string; person?: MemorialSubject; onClose: () => void; onSubmit: (solarDate: string, period: CeremonyPeriod) => Promise<void> }) {
  const [date, setDate] = useState(toSolarDateString(getVietnamToday()));
  const [period, setPeriod] = useState<CeremonyPeriod>('morning');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(''); setSaving(true);
    try { await onSubmit(date, period); onClose(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể lưu đăng ký.'); }
    finally { setSaving(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}><DialogContent className="prayer-dialog" showCloseButton={false}><DialogHeader><DialogTitle className="prayer-dialog-title">{title}</DialogTitle></DialogHeader><form onSubmit={(event) => void submit(event)}>
    <div className="prayer-dialog-body">
    {person && <dl className="prayer-subject">{memorialDetails(person).map((detail) => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>}
    <LunarDatePicker label="Ngày lễ (âm lịch)" value={date} minDate={getVietnamToday()} onChange={setDate} required />
    <fieldset className="period-options"><legend>Thời khóa</legend><RadioGroup value={period} onValueChange={(value) => setPeriod(value as CeremonyPeriod)}>{(Object.entries(ceremonyPeriodLabels) as Array<[CeremonyPeriod, string]>).map(([key, label]) => <Label className="prayer-period-choice" key={key} htmlFor={`prayer-period-${key}`}><RadioGroupItem id={`prayer-period-${key}`} value={key} />{label}</Label>)}</RadioGroup></fieldset>
    {error && <p role="alert" className="notice">{error}</p>}
    </div>
    <DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={onClose}>Hủy</Button><Button type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Xác nhận đăng ký'}</Button></DialogFooter>
  </form></DialogContent></Dialog>;
}
