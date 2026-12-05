import { ChangeEvent, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { DeceasedPerson } from '../deceased-person-repository';
import { ImportPreview, deceasedPersonCsvHeaders, parseDeceasedPersonCsv } from '../deceased-person-repository';
import { Button } from '@components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui/table';

export function DeceasedPersonImportDialog({ existingCodes, onConfirm, onClose }: { existingCodes: string[]; onConfirm: (people: DeceasedPerson[]) => Promise<void>; onClose: () => void }) {
  const [preview, setPreview] = useState<ImportPreview | null>(null); const [fileError, setFileError] = useState(''); const [saving, setSaving] = useState(false); const [fileName, setFileName] = useState('');
  function chooseFile(event: ChangeEvent<HTMLInputElement>) { const file = event.target.files?.[0]; if (!file) return; setFileName(file.name);
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') { setFileError('Chỉ nhận file CSV UTF-8.'); setPreview(null); return; }
    const reader = new FileReader(); reader.onload = () => { setPreview(parseDeceasedPersonCsv(String(reader.result ?? ''), existingCodes)); setFileError(''); }; reader.onerror = () => setFileError('Không thể đọc file CSV.'); reader.readAsText(file, 'UTF-8'); }
  const errors = preview?.invalidRows.length ?? 0; const valid = preview?.validRows.length ?? 0;
  async function confirm() { if (!preview || errors > 0) return; setSaving(true); setFileError(''); try { await onConfirm(preview.validRows); onClose(); } catch (cause) { setFileError(cause instanceof Error ? cause.message : 'Không thể import danh sách.'); } finally { setSaving(false); } }
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
    <DialogContent className="import-dialog" showCloseButton={false}>
      <DialogHeader>
        <div><p className="eyebrow">IMPORT DANH MỤC</p><DialogTitle>Import hương linh</DialogTitle></div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Đóng import" disabled={saving} onClick={onClose}><X aria-hidden="true" /></Button>
      </DialogHeader>
      <div className="import-body">
        <div className="import-guide">
          <p>Ngày mất nhập theo lịch âm dạng <code>dd/mm</code>, không ghi năm. Cột tùy chọn <code>thang_nhuan</code> (true/false) để chỉ tháng nhuận.</p>
          <p className="import-guide-label">Cột bắt buộc</p>
          <ul className="import-columns">{deceasedPersonCsvHeaders.map((header) => <li key={header}><code>{header}</code></li>)}</ul>
        </div>
        <Label className="import-file-picker">
          <Input className="sr-only" aria-label="Chọn file CSV" type="file" accept=".csv,text/csv" onChange={chooseFile} />
          <span className="import-file-button"><Upload aria-hidden="true" /> Chọn file CSV</span>
          <span className="import-file-name">{fileName || 'Chưa chọn file nào'}</span>
        </Label>
        {fileError && <p role="alert" className="notice">{fileError}</p>}
        {preview && <>
          <p className="import-summary">{valid} dòng hợp lệ, {errors} dòng lỗi</p>
          <div className="preview-table"><Table><TableHeader><TableRow><TableHead>Dòng</TableHead><TableHead>Mã số</TableHead><TableHead>Họ tên</TableHead><TableHead>Kết quả</TableHead></TableRow></TableHeader><TableBody>{preview.rows.map((row) => <TableRow key={row.rowNumber}><TableCell>{row.rowNumber}</TableCell><TableCell>{row.person?.code}</TableCell><TableCell>{row.person?.fullName}</TableCell><TableCell>{row.errors.length ? row.errors.map((error) => <p key={error} className="row-error">{error}</p>) : 'Sẵn sàng'}</TableCell></TableRow>)}</TableBody></Table></div>
          {errors > 0 && <p className="notice" role="alert">Hãy sửa file nguồn rồi chọn lại; không thể xác nhận khi còn lỗi.</p>}
        </>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Đóng</Button>
        <Button type="button" disabled={!preview || errors > 0 || valid === 0 || saving} onClick={() => void confirm()}>{saving ? 'Đang import…' : `Xác nhận thêm ${valid} người`}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}