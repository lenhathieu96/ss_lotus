'use client';

import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Button } from '@components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@components/ui/popover';
import type { ManagedPagoda } from '../settings-repository';

/**
 * Pagodas shown as removable tags with a dropdown to add more. Archived pagodas can only stay
 * selected when the account already has them; they cannot be added again.
 */
export function PagodaTagSelect({ pagodas, selectedIds, disabled, emptyLabel = 'Chưa chọn chùa nào', onChange }: Readonly<{
  pagodas: readonly ManagedPagoda[];
  selectedIds: readonly string[];
  disabled?: boolean;
  emptyLabel?: string;
  onChange: (ids: string[]) => void;
}>) {
  const [open, setOpen] = useState(false);
  const selected = pagodas.filter((pagoda) => selectedIds.includes(pagoda.id));
  const available = pagodas.filter((pagoda) => !pagoda.archivedAt && !selectedIds.includes(pagoda.id));

  function add(id: string) {
    onChange([...selectedIds, id]);
    if (available.length <= 1) setOpen(false);
  }

  return <div className="tag-select" role="group" aria-label="Chùa được phép truy cập">
    <div className="tag-select-tags">
      {selected.length === 0 && <span className="tag-select-empty">{emptyLabel}</span>}
      {selected.map((pagoda) => <span key={pagoda.id} className="tag-select-tag">
        {pagoda.name}{pagoda.archivedAt ? ' (đã ẩn)' : ''}
        <button type="button" className="tag-select-remove" aria-label={`Bỏ ${pagoda.name}`} disabled={disabled} onClick={() => onChange(selectedIds.filter((id) => id !== pagoda.id))}><X aria-hidden="true" /></button>
      </span>)}
    </div>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" className="tag-select-toggle" aria-label="Thêm chùa" disabled={disabled || available.length === 0}><ChevronDown aria-hidden="true" /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="tag-select-menu">
        {available.map((pagoda) => <button key={pagoda.id} type="button" className="tag-select-option" onClick={() => add(pagoda.id)}>{pagoda.name}</button>)}
      </PopoverContent>
    </Popover>
  </div>;
}
