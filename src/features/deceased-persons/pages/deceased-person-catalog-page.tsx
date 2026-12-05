"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@components/ui/dropdown-menu';
import { Card } from '@components/ui/card';
import { PageHeader } from '@components/layout/page-header';
import { toDisplayName } from '@lib/utils';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { Skeleton } from '@components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui/table';
import { DeceasedPersonForm } from "../components/deceased-person-form";
import { deceasedPersonCatalogReducer } from "../deceased-person-repository";
import { DeceasedPerson, searchDeceasedPerson } from "../deceased-person-repository";
import { DeceasedPersonImportDialog } from "../components/deceased-person-import-dialog";
import { createDeceasedPerson, importDeceasedPeople, listDeceasedPeople, updateDeceasedPersonAssociation } from "../deceased-person-repository";
import { formatLunarDayMonth, formatSolarAsLunar, fromSolarDate, getVietnamToday, isDeathAnniversaryMonth } from "@features/calendar/lunar-date-domain";
import { createMemorialRegistration } from "@features/prayer/prayer-repository";
import { PrayerRegistrationDialog } from "@features/prayer/components/prayer-registration-dialog";

type CatalogFilter = "all" | "linked" | "unlinked" | "anniversary";

function isLinked(person: DeceasedPerson): boolean {
  return Boolean(person.householdReference && person.familyReference);
}

export function DeceasedPersonCatalogPage() {
  const [state, dispatch] = useReducer(deceasedPersonCatalogReducer, { people: [] });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const createTriggerRef = useRef<HTMLButtonElement>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [association, setAssociation] = useState({ householdReference: "", familyReference: "" });
  const [savingAssociation, setSavingAssociation] = useState(false);
  const [prayingFor, setPrayingFor] = useState<DeceasedPerson | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try { dispatch({ type: "catalog-loaded", people: await listDeceasedPeople() }); setLoadError(""); }
    catch (cause) { setLoadError(cause instanceof Error ? cause.message : "Không thể tải danh mục."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  async function addPerson(person: DeceasedPerson) { await createDeceasedPerson(person); setCreateOpen(false); await reload(); }
  async function importPeople(people: DeceasedPerson[]) { await importDeceasedPeople(people); await reload(); }
  async function saveAssociation(person: DeceasedPerson) {
    setSavingAssociation(true);
    try { await updateDeceasedPersonAssociation({ ...person, ...association }); setEditing(null); await reload(); }
    catch (cause) { setLoadError(cause instanceof Error ? cause.message : "Không thể cập nhật liên kết hộ gia đình."); }
    finally { setSavingAssociation(false); }
  }
  const currentLunarMonth = fromSolarDate(getVietnamToday());
  const filterCounts: Record<CatalogFilter, number> = {
    all: state.people.length,
    linked: state.people.filter(isLinked).length,
    unlinked: state.people.filter((person) => !isLinked(person)).length,
    anniversary: state.people.filter((person) => isDeathAnniversaryMonth(person.dateOfDeath, currentLunarMonth)).length,
  };
  const filters: Array<{ id: CatalogFilter; label: string }> = [
    { id: "all", label: "Tất cả" },
    { id: "linked", label: "Có hộ liên kết" },
    { id: "unlinked", label: "Chưa liên kết" },
    { id: "anniversary", label: "Giỗ trong tháng này" },
  ];
  const matchesFilter = (person: DeceasedPerson) => {
    if (filter === "linked") return isLinked(person);
    if (filter === "unlinked") return !isLinked(person);
    if (filter === "anniversary") return isDeathAnniversaryMonth(person.dateOfDeath, currentLunarMonth);
    return true;
  };
  const results = state.people.filter((person) => matchesFilter(person) && searchDeceasedPerson(person, query));

  return <section className="page catalog-page">
    <PageHeader title="Hương linh" actions={<><Button type="button" variant="catalog" onClick={() => setImportOpen(true)}>Nhập CSV</Button><Button ref={createTriggerRef} type="button" onClick={(event) => { event.currentTarget.focus(); setCreateOpen(true); }}>Thêm hương linh</Button></>} />
    {loadError && <p role="alert" className="notice">{loadError}</p>}
    <Label className="catalog-search catalog-search-wide"><span className="visually-hidden">Tìm theo mã, họ tên hoặc pháp danh</span><Input type="search" aria-label="Tìm theo mã, họ tên hoặc pháp danh" placeholder="Tìm theo mã số, họ tên hoặc pháp danh" value={query} onChange={(event) => setQuery(event.target.value)} /></Label>
    <div className="catalog-filters" role="group" aria-label="Lọc hương linh">{filters.map(({ id, label }) => <button key={id} type="button" className="catalog-filter" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}<span>{filterCounts[id]}</span></button>)}</div>
    <Card className="catalog-list">
      {loading ? <div className="empty-panel" role="status"><Skeleton className="h-8 w-48" /><span>Đang tải danh mục…</span></div> : results.length === 0 ? <div className="empty-panel catalog-empty"><p>Chưa có hương linh phù hợp.</p><small>Thử đổi bộ lọc, thêm hương linh mới, hoặc nhập danh sách từ tệp CSV.</small></div> : <div className="catalog-table-wrap"><Table><TableHeader><TableRow><TableHead>Mã số</TableHead><TableHead>Họ tên / pháp danh</TableHead><TableHead>Ngày mất</TableHead><TableHead>Hộ / gia đình</TableHead><TableHead>Cầu siêu</TableHead><TableHead>Thao tác</TableHead></TableRow></TableHeader><TableBody>{results.map((person) => <TableRow key={person.id ?? person.code}><TableCell>{person.code}</TableCell><TableCell>{toDisplayName(person.fullName)}{person.dharmaName && <small>Pháp danh: {toDisplayName(person.dharmaName)}</small>}<small>Người đăng ký: {person.createdBy}</small></TableCell><TableCell>{formatLunarDayMonth(person.dateOfDeath)}</TableCell><TableCell>{editing === person.id ? <div className="association-editor"><Label className="form-field">Mã hộ<Input inputMode="numeric" value={association.householdReference} onChange={(event) => setAssociation({ ...association, householdReference: event.target.value })} /></Label><Label className="form-field">Mã gia đình<Input inputMode="numeric" value={association.familyReference} onChange={(event) => setAssociation({ ...association, familyReference: event.target.value })} /></Label><small>Để trống cả hai để gỡ liên kết.</small></div> : person.householdReference && person.familyReference ? `${person.householdReference} / ${person.familyReference}` : "Chưa gắn hộ"}</TableCell><TableCell>{person.prayerHistory?.length ? person.prayerHistory.map((history, index) => <small key={`${history.date}-${index}`}>{formatSolarAsLunar(history.date)} · {{ morning: "Sáng", afternoon: "Chiều", evening: "Tối" }[history.period]}</small>) : <small>Chưa đăng ký</small>}</TableCell><TableCell className="catalog-actions">{editing === person.id ? <><Button type="button" size="sm" disabled={savingAssociation} onClick={() => void saveAssociation(person)}>{savingAssociation ? "Đang lưu…" : "Lưu"}</Button><Button type="button" variant="catalog" size="sm" onClick={() => setEditing(null)}>Hủy</Button></> : <><Button type="button" size="sm" onClick={() => setPrayingFor(person)}>Đăng ký Cầu siêu</Button><DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="catalog" size="icon-sm" aria-label={`Thêm thao tác cho ${toDisplayName(person.fullName)}`}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem onSelect={() => { setAssociation({ householdReference: person.householdReference ?? "", familyReference: person.familyReference ?? "" }); setEditing(person.id ?? null); }}>Liên kết hộ</DropdownMenuItem></DropdownMenuContent></DropdownMenu></>}</TableCell></TableRow>)}</TableBody></Table></div>}
    </Card>
    {createOpen && <DeceasedPersonForm codes={state.people.map((person) => person.code)} onAdd={addPerson} onClose={() => setCreateOpen(false)} focusReturnTarget={() => createTriggerRef.current} />}
    {importOpen && <DeceasedPersonImportDialog existingCodes={state.people.map((person) => person.code)} onClose={() => setImportOpen(false)} onConfirm={importPeople} />}
    {prayingFor && <PrayerRegistrationDialog title={`Đăng ký Cầu siêu · ${prayingFor.fullName}`} onClose={() => setPrayingFor(null)} onSubmit={async (date, period) => { await createMemorialRegistration(prayingFor.id!, date, period); await reload(); }} />}
  </section>;
}
