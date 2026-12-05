'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@components/ui/button';
import { Breadcrumb } from '@components/layout/breadcrumb';
import { BookOpen, FolderTree, Files, ListChecks, Upload } from 'lucide-react';
import { LIBRARY_MAX_PDF_MB, LibraryAdminDocument, LibraryCategory } from '../library-repository';
import { createLibraryCategory, deleteLibraryCategory, listLibraryCategories, listLibraryDocumentsAdmin, reorderLibraryCategories, updateLibraryCategory, updateLibraryDocument } from '../library-repository';
import { cleanupLibraryUploads, deleteLibraryDocument, reconcileLibraryDocument, recoverLibraryUpload } from '../library-repository';
import { LibraryBatchUploadDialog } from '../components/library-batch-upload-dialog';
import { LibraryCategoryManager } from '../components/library-category-manager';
import { LibraryDocumentEditor } from '../components/library-document-editor';
import { LibraryMaintenancePanel } from '../components/library-maintenance-panel';
import { LibraryUploadForm } from '../components/library-upload-form';
import { LibraryAdminCatalog } from '../components/library-admin-catalog';
import { LibraryToolDialog } from '../components/library-tool-dialog';

export function LibraryAdminPage() {
  const [categories, setCategories] = useState<LibraryCategory[]>([]);
  const [documents, setDocuments] = useState<LibraryAdminDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [singleOpen, setSingleOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [editing, setEditing] = useState<LibraryAdminDocument | null>(null);
  const [tool, setTool] = useState<'categories' | 'uploads' | null>(null);
  const [managementBusy, setManagementBusy] = useState(false);
  const lastOpener = useRef<HTMLElement | null>(null);
  const hadManagementDialog = useRef(false);

  useEffect(() => {
    if (tool || singleOpen || batchOpen) { hadManagementDialog.current = true; return; }
    if (!hadManagementDialog.current) return;
    const frame = requestAnimationFrame(() => lastOpener.current?.focus());
    hadManagementDialog.current = false;
    return () => cancelAnimationFrame(frame);
  }, [tool, singleOpen, batchOpen]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [categoryRows, documentRows] = await Promise.all([listLibraryCategories(), listLibraryDocumentsAdmin()]);
      setCategories(categoryRows); setDocuments(documentRows); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể tải thư viện.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  async function cleanupExpired() {
    await cleanupLibraryUploads();
    await reload();
  }

  async function manage<T,>(action: () => Promise<T>): Promise<T> {
    setManagementBusy(true);
    try { return await action(); }
    finally { setManagementBusy(false); }
  }

  function openFrom(event: { currentTarget: HTMLElement }, open: () => void) {
    lastOpener.current = event.currentTarget;
    open();
  }

  const pendingCount = documents.filter((document) => ['pending', 'cleaning', 'deleting'].includes(document.status)).length;

  async function deleteDocument(document: LibraryAdminDocument) {
    if (!window.confirm(`Xóa “${document.title}”?`)) return;
    setError('');
    try {
      await deleteLibraryDocument(document.id);
      await reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Không thể xóa tài liệu.'); await reload(); }
  }

  return <section className="page library-admin-page">
    <h1 className="sr-only">Quản lý thư viện</h1>
    <Breadcrumb items={[{ label: 'Thư viện', href: '/thu-vien' }, { label: 'Quản lý' }]} />
    <section className="library-admin-panel" aria-labelledby="library-admin-panel-title">
      <header>
        <h2 id="library-admin-panel-title">Công cụ quản lý</h2>
        <p className="library-admin-panel-summary"><span><BookOpen size={16} aria-hidden="true" /> {documents.filter((document) => document.status === 'published').length} tài liệu</span><span>{categories.length} đầu mục</span></p>
      </header>
      <div className="library-admin-actions" role="toolbar" aria-label="Công cụ quản lý thư viện">
      <Button onClick={(event) => openFrom(event, () => setSingleOpen(true))}><Upload aria-hidden="true" /> Thêm tài liệu</Button>
      <Button variant="outline" onClick={(event) => openFrom(event, () => setBatchOpen(true))}><Files aria-hidden="true" /> Import nhiều PDF</Button>
      <Button variant="outline" onClick={(event) => openFrom(event, () => setTool('categories'))}><FolderTree aria-hidden="true" /> Quản lý đầu mục</Button>
      <Button variant="outline" onClick={(event) => openFrom(event, () => setTool('uploads'))}><ListChecks aria-hidden="true" /> Lượt tải cần xử lý{pendingCount > 0 && <span className="library-pending-count">{pendingCount}<span className="sr-only"> lượt cần xử lý</span></span>}</Button>
      </div>
      <p className="library-management-hint">Mỗi tệp PDF có dung lượng tối đa {LIBRARY_MAX_PDF_MB} MB.</p>
    </section>
    {error && <p role="alert" className="notice">{error} <Button variant="catalog" onClick={() => void reload()}>Thử lại</Button></p>}
    <LibraryAdminCatalog categories={categories} documents={documents} loading={loading} onEdit={setEditing} onDelete={(document) => void deleteDocument(document)} />
    {tool === 'categories' && <LibraryToolDialog title="Quản lý đầu mục" busy={managementBusy} onClose={() => setTool(null)}>
      <LibraryCategoryManager categories={categories} onCreate={(name) => manage(async () => { await createLibraryCategory(name); await reload(); })} onUpdate={(category) => manage(async () => { await updateLibraryCategory(category); await reload(); })} onReorder={(ids) => manage(async () => { await reorderLibraryCategories(ids); await reload(); })} onDelete={(id) => manage(async () => { await deleteLibraryCategory(id); await reload(); })} />
    </LibraryToolDialog>}
    {tool === 'uploads' && <LibraryToolDialog title="Lượt tải cần xử lý" busy={managementBusy} onClose={() => setTool(null)}>
      {pendingCount ? <LibraryMaintenancePanel documents={documents} onCleanup={() => manage(cleanupExpired)} onReconcileDelete={(document) => manage(async () => { await reconcileLibraryDocument(document.id); await reload(); })} onRecoverUpload={(document) => manage(async () => { const result = await recoverLibraryUpload(document.id); if (result.status === 'published' || result.status === 'reupload_required') await reload(); return result.message; })} /> : <p className="empty-panel" role="status">Tất cả lượt tải đã được xử lý.</p>}
    </LibraryToolDialog>}
    <LibraryUploadForm open={singleOpen} categories={categories} onClose={() => setSingleOpen(false)} onComplete={reload} />
    <LibraryBatchUploadDialog open={batchOpen} categories={categories} onClose={() => setBatchOpen(false)} onComplete={reload} />
    {editing && <LibraryDocumentEditor document={editing} categories={categories} onClose={() => setEditing(null)} onSave={async (value) => { await updateLibraryDocument(value); setEditing(null); await reload(); }} />}
  </section>;
}
