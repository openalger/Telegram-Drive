import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import * as Primitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import i18n from '../../i18n';
import { Dialog, DialogOverlay, DialogHeader, DialogFooter, DialogTitle, DialogDescription, useDialogOpener } from './Dialog';
import { cx } from './cx';

export const Sheet = Dialog;
export const SheetTrigger = Primitive.Trigger;
export const SheetClose = Primitive.Close;
export const SheetHeader = DialogHeader;
export const SheetFooter = DialogFooter;
export const SheetTitle = DialogTitle;
export const SheetDescription = DialogDescription;
const positions = {
  right: 'inset-y-0 end-0 h-full w-[min(420px,100vw)] border-s',
  left: 'inset-y-0 start-0 h-full w-[min(420px,100vw)] border-e',
  top: 'inset-x-0 top-0 max-h-[90dvh] border-b',
  bottom: 'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)]',
};
export const SheetContent = forwardRef<ElementRef<typeof Primitive.Content>, ComponentPropsWithoutRef<typeof Primitive.Content> & { side?: keyof typeof positions; showCloseButton?: boolean }>(function SheetContent({ side = 'right', className, children, showCloseButton = true, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) {
  const opener = useDialogOpener();
  return <Primitive.Portal><DialogOverlay /><Primitive.Content ref={ref} aria-describedby={undefined} onOpenAutoFocus={onOpenAutoFocus} onCloseAutoFocus={event => { onCloseAutoFocus?.(event); if (!event.defaultPrevented) { event.preventDefault(); opener.current?.focus({ preventScroll: true }); } }} className={cx('fixed z-[201] flex flex-col overflow-hidden border-app-border bg-app-surface text-app-text shadow-[var(--shadow-floating)] outline-none', positions[side], className)} {...props}>
    {children}
    {showCloseButton && <Primitive.Close aria-label={i18n.t('common.close')} className="quiet-control absolute end-4 top-4 flex h-9 w-9 items-center justify-center text-app-text-secondary hover:text-app-text"><X className="h-4 w-4" aria-hidden="true" /></Primitive.Close>}
  </Primitive.Content></Primitive.Portal>;
});
