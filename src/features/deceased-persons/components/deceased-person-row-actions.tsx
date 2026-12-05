import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@components/ui/dropdown-menu';

const HOVER_CLOSE_DELAY_MS = 150;

/**
 * One "⋯" button per row. A mouse hover opens the menu and leaving it closes it after a short
 * delay; click, touch and keyboard still toggle it normally.
 */
export function DeceasedPersonRowActions({ personName, onRegisterPrayer, onLinkHousehold }: Readonly<{
  personName: string;
  onRegisterPrayer: () => void;
  onLinkHousehold: () => void;
}>) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const openedByHover = useRef(false);

  function cancelClose() {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }
  function closeSoon() {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), HOVER_CLOSE_DELAY_MS);
  }
  useEffect(() => cancelClose, []);

  return <DropdownMenu open={open} modal={false} onOpenChange={(next) => { cancelClose(); if (!next) openedByHover.current = false; setOpen(next); }}>
    <DropdownMenuTrigger asChild>
      <Button
        type="button" variant="catalog" size="icon-sm" aria-label={`Thao tác cho ${personName}`}
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') { openedByHover.current = true; cancelClose(); setOpen(true); } }}
        onPointerLeave={closeSoon}
        // A click on an already hover-opened menu must not toggle it shut.
        onPointerDown={(event) => { if (open && openedByHover.current) event.preventDefault(); }}
      ><MoreHorizontal aria-hidden="true" /></Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent
      onPointerEnter={cancelClose}
      onPointerLeave={closeSoon}
    >
      <DropdownMenuItem onSelect={onRegisterPrayer}>Đăng ký Cầu siêu</DropdownMenuItem>
      <DropdownMenuItem onSelect={onLinkHousehold}>Liên kết hộ</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
