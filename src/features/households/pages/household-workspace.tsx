'use client';

import { DndContext, DragEndEvent, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FormEvent, useEffect, useReducer, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CalendarDays, Plus, Printer, Save, Search, X } from 'lucide-react';
import { FamilyCard } from '../components/family-card';
import { Member } from '../household-repository';
import { createDraftHousehold, householdReducer } from '../household-repository';
import { createHousehold, searchHouseholds } from '../household-repository';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@components/ui/alert-dialog';
import { Button } from '@components/ui/button';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { Breadcrumb } from '@components/layout/breadcrumb';
import { PageHeader } from '@components/layout/page-header';
import { toDisplayName } from '@lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui/select';

// Wait for a pause in typing before querying; each search is a database round trip.
const SEARCH_DEBOUNCE_MS = 350;

function nextMemberId() { return `member-${crypto.randomUUID()}`; }

export function HouseholdWorkspace() {
  const router = useRouter();
  const [state, dispatch] = useReducer(householdReducer, undefined, createDraftHousehold);
  const [address, setAddress] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberDharmaName, setMemberDharmaName] = useState('');
  const [selectedFamilyId, setSelectedFamilyId] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Awaited<ReturnType<typeof searchHouseholds>>>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const searchRequestId = useRef(0);
  const lastSearchedQuery = useRef('');
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const household = state.household;
  // Fill the family automatically: keep an explicit choice, otherwise use the newest family.
  const familyIds = household?.families.map((family) => family.id) ?? [];
  const activeFamilyId = familyIds.includes(selectedFamilyId) ? selectedFamilyId : (familyIds.at(-1) ?? '');

  function addFamily(event: FormEvent) {
    event.preventDefault();
    if (!address.trim()) return;
    dispatch({ type: 'family-added', address });
    setError(null);
    setAddress('');
  }
  function addMember(event: FormEvent) {
    event.preventDefault();
    if (!activeFamilyId || !memberName.trim()) return;
    const dharmaName = memberDharmaName.trim();
    const member: Member = { id: nextMemberId(), fullName: memberName, ...(dharmaName ? { dharmaName } : {}) };
    dispatch({ type: 'member-added', familyId: activeFamilyId, member });
    setError(null);
    setMemberName('');
    setMemberDharmaName('');
  }

  async function save() {
    if (!household || !state.canSave || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await createHousehold(household);
      dispatch({ type: 'saved', household: saved });
      router.push(`/households/${saved.id}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Không thể lưu hộ gia đình.');
    } finally {
      setSaving(false);
    }
  }
  async function runSearch(rawQuery: string) {
    const query = rawQuery.trim();
    if (!query) return;
    lastSearchedQuery.current = query;
    const requestId = searchRequestId.current + 1;
    searchRequestId.current = requestId;
    setSearching(true);
    setSearchError(null);
    setHasSearched(true);
    try {
      const results = await searchHouseholds(query);
      if (requestId === searchRequestId.current) setSearchResults(results);
    } catch (searchError) {
      if (requestId === searchRequestId.current) {
        setSearchResults([]);
        setSearchError(searchError instanceof Error ? searchError.message : 'Không thể tìm hộ gia đình.');
      }
    } finally {
      if (requestId === searchRequestId.current) setSearching(false);
    }
  }
  function findHouseholds(event: FormEvent) {
    event.preventDefault();
    void runSearch(searchQuery);
  }
  function updateSearchQuery(query: string) {
    setSearchQuery(query);
    if (query.trim()) return;
    searchRequestId.current += 1;
    lastSearchedQuery.current = '';
    setSearchResults([]);
    setSearchError(null);
    setHasSearched(false);
    setSearching(false);
  }
  // Search while typing; earlier results stay visible until the newer ones arrive.
  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) return;
    const timer = window.setTimeout(() => {
      // A manual search may have run for this text while the timer was waiting.
      if (query !== lastSearchedQuery.current) void runSearch(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);
  function onDragEnd(event: DragEndEvent) {
    if (!household || !event.over || event.active.id === event.over.id) return;
    const source = household.families.find((family) => family.members.some((member) => member.id === event.active.id));
    const destination = household.families.find((family) => `family-target:${family.id}` === event.over?.id || family.members.some((member) => member.id === event.over?.id));
    if (!source || !destination) return;
    const fromIndex = source.members.findIndex((member) => member.id === event.active.id);
    const overIndex = destination.members.findIndex((member) => member.id === event.over?.id);
    const toIndex = overIndex < 0 ? destination.members.length : overIndex;
    if (source.id === destination.id) {
      dispatch({ type: 'members-reordered', familyId: source.id, fromIndex, toIndex });
      return;
    }
    dispatch({ type: 'member-moved', memberId: String(event.active.id), fromFamilyId: source.id, toFamilyId: destination.id, toIndex });
  }

  return <section className="page household-page">
    {creating ? <h1 className="sr-only">Cầu An</h1> : <PageHeader title="Cầu An" actions={<><span className="season-pill"><CalendarDays aria-hidden="true" />Mùng 1 – 15 tháng Giêng</span><Button type="button" onClick={() => setCreating(true)}><Plus aria-hidden="true" />{household ? 'Tiếp tục bản nháp' : 'Thêm hộ'}</Button></>} />}
    {creating ? <Breadcrumb items={[{ label: 'Cầu An', onSelect: () => setCreating(false) }, { label: 'Thêm hộ mới' }]} /> : <>
      <section className="household-search-panel" aria-label="Tìm hộ gia đình">
        <form role="search" onSubmit={findHouseholds}>
          <Label className="sr-only" htmlFor="household-query">Mã hộ, mã gia đình, họ tên, pháp danh hoặc địa chỉ</Label>
          <div className="household-search-line">
            <div className="household-input-icon"><Search aria-hidden="true" /><Input id="household-query" value={searchQuery} onChange={(event) => updateSearchQuery(event.target.value)} placeholder="Tìm theo mã hộ, họ tên, pháp danh hoặc địa chỉ…" aria-describedby="household-search-help" autoComplete="off" required />{searchQuery && <Button type="button" variant="ghost" className="household-clear-query" aria-label="Xóa từ khóa tìm kiếm" onClick={() => updateSearchQuery('')}><X aria-hidden="true" /></Button>}</div>
            <Button disabled={searching}>{searching ? 'Đang tìm…' : 'Tìm kiếm'}<ArrowRight aria-hidden="true" /></Button>
          </div>
          <div className="household-search-hints"><span id="household-search-help">Gõ có dấu hay không dấu đều được, rồi nhấn Enter · tối đa 50 hộ mỗi lần tìm</span><span role="status" aria-live="polite">{searching ? 'Đang tìm kiếm…' : hasSearched && !searchError ? `${searchResults.length} hộ phù hợp` : ''}</span></div>
        </form>
      </section>
      <div className="household-results-table" aria-busy={searching}>
        {searchResults.length > 0 && !searchError && <div className="household-table-header" aria-hidden="true"><span>MÃ HỘ</span><span>ĐỊA CHỈ</span><span>CHỦ HỘ</span><span /></div>}
        {searchError ? <div className="household-search-empty" role="alert"><h3>Không thể tìm hộ gia đình</h3><p>{searchError}</p></div> : searching && searchResults.length === 0 ? <div className="household-search-empty"><Search aria-hidden="true" /><p>Đang tìm hồ sơ phù hợp…</p></div> : searchResults.length > 0 ? searchResults.map((result) => <button key={result.id} type="button" className="household-result-row" onClick={() => router.push(`/households/${result.id}`)}>
          <span className="household-code">#{result.businessNumber}</span>
          <span className="household-address-block"><strong>{result.addresses.join(' · ') || 'Chưa có địa chỉ'}</strong><small>{result.familyCount} gia đình · {result.memberCount} thành viên{result.legacyNumber ? ` · Mã cũ: ${result.legacyNumber}` : ''}</small></span>
          <span className="household-names"><strong>{result.headMember?.fullName ? toDisplayName(result.headMember.fullName) : 'Chưa xác định chủ hộ'}</strong>{result.headMember?.dharmaName && <small>Pháp danh: {toDisplayName(result.headMember.dharmaName)}</small>}</span>
          <span className="household-open-result"><ArrowRight aria-hidden="true" /><span className="sr-only">Mở hộ {result.businessNumber}</span></span>
        </button>) : <div className="household-search-empty"><Search aria-hidden="true" /><h3>{hasSearched ? 'Không tìm thấy hộ phù hợp' : 'Tìm hồ sơ hộ gia đình'}</h3><p>{hasSearched ? 'Thử mã hộ, họ tên, pháp danh hoặc địa chỉ khác.' : 'Nhập thông tin ở trên để tra cứu hồ sơ hiện có.'}</p></div>}
      </div>
    </>}
    {creating && <>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="household-create-layout"><div>
    <section className="household-actions" aria-label="Thêm dữ liệu hộ gia đình">
      <form onSubmit={addFamily}><Label className="form-field">Địa chỉ gia đình<Input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Ví dụ: 12 Lê Lợi" required /></Label><Button type="submit"><Plus aria-hidden="true" /> Thêm gia đình</Button></form>
      {household && <form onSubmit={addMember}><Label className="form-field">Thành viên<Input value={memberName} onChange={(event) => setMemberName(event.target.value)} placeholder="Họ và tên" required /></Label><Label className="form-field">Pháp danh<Input value={memberDharmaName} onChange={(event) => setMemberDharmaName(event.target.value)} placeholder="Nếu có" /></Label><div className="form-field"><Label id="family-select-label">Gia đình</Label><Select value={activeFamilyId} onValueChange={setSelectedFamilyId} required><SelectTrigger aria-labelledby="family-select-label"><SelectValue placeholder="Chọn gia đình" /></SelectTrigger><SelectContent>{household.families.map((family) => <SelectItem key={family.id} value={family.id}>{family.address}</SelectItem>)}</SelectContent></Select></div><Button type="submit"><Plus aria-hidden="true" /> Thêm thành viên</Button></form>}
    </section>
    {!household ? <section className="empty-panel"><Search aria-hidden="true" /><h2>Thêm hộ gia đình mới</h2><p>Thêm địa chỉ gia đình đầu tiên, sau đó bổ sung thành viên để lưu hồ sơ.</p></section> : <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={household.families.flatMap((family) => family.members.map((member) => member.id))} strategy={verticalListSortingStrategy}><div className="family-grid">{household.families.map((family) => <FamilyCard key={family.id} family={family} />)}</div></SortableContext></DndContext>}
    </div></div>
    {household && <footer className="editor-footer"><Button type="button" variant="ghost" className="text-button" onClick={() => setConfirmDiscard(true)}><X aria-hidden="true" /> Đóng và bỏ bản nháp</Button><span>{state.canSave ? 'Sẵn sàng lưu thay đổi' : 'Mỗi gia đình cần có ít nhất một thành viên.'}</span><div><Button type="button" disabled={!state.canSave || saving} onClick={() => void save()}><Save aria-hidden="true" /> {saving ? 'Đang lưu…' : 'Lưu thay đổi'}</Button><Button type="button" disabled={!state.canPrint} variant="secondary"><Printer aria-hidden="true" /> In A5</Button></div></footer>}
    </>}
    <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Bỏ bản nháp</AlertDialogTitle><AlertDialogDescription>Các thay đổi chưa lưu sẽ bị mất. Bạn có muốn tiếp tục?</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Ở lại</AlertDialogCancel><AlertDialogAction onClick={() => { dispatch({ type: 'cleared' }); setConfirmDiscard(false); setCreating(false); setSelectedFamilyId(''); setAddress(''); setMemberName(''); setError(null); }}>Bỏ bản nháp</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
