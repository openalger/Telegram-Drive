import { createContext, forwardRef, useContext, useRef, useState, type ComponentPropsWithoutRef, type ElementRef, type HTMLAttributes, type RefObject } from 'react';
import * as Primitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import i18n from '../../i18n';
import { cx } from './cx';

const OpenerContext = createContext<RefObject<HTMLElement | null> | null>(null);

export function Dialog({ open, defaultOpen = false, onOpenChange, ...props }: ComponentPropsWithoutRef<typeof Primitive.Root>) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open ?? internalOpen;
  const wasOpen = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  if (isOpen && !wasOpen.current) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  wasOpen.current = isOpen;
  return <OpenerContext.Provider value={opener}><Primitive.Root open={isOpen} onOpenChange={value => { if (value) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; if (open === undefined) setInternalOpen(value); onOpenChange?.(value); }} {...props} /></OpenerContext.Provider>;
}

export function useDialogOpener() {
  return useContext(OpenerContext)!;
}
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;
export const DialogPortal = Primitive.Portal;
export const DialogOverlay = forwardRef<ElementRef<typeof Primitive.Overlay>, ComponentPropsWithoutRef<typeof Primitive.Overlay>>(function DialogOverlay({ className, ...props }, ref) {
  return <Primitive.Overlay ref={ref} className={cx('fixed inset-0 z-[200] bg-app-overlay backdrop-blur-[6px] data-[state=open]:animate-in data-[state=closed]:animate-out fade-in-0 fade-out-0 duration-150', className)} {...props} />;
});
export const DialogContent = forwardRef<ElementRef<typeof Primitive.Content>, ComponentPropsWithoutRef<typeof Primitive.Content> & { showCloseButton?: boolean }>(function DialogContent({ className, children, asChild, showCloseButton = true, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) {
  const opener = useDialogOpener();
  return <Primitive.Portal><DialogOverlay /><Primitive.Content ref={ref} asChild={asChild} aria-describedby={undefined} onOpenAutoFocus={onOpenAutoFocus} onCloseAutoFocus={event => { onCloseAutoFocus?.(event); if (!event.defaultPrevented) { event.preventDefault(); opener.current?.focus({ preventScroll: true }); } }} className={cx('fixed start-1/2 top-1/2 z-[201] flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-app-border bg-app-surface text-app-text shadow-[var(--shadow-floating),inset_0_1px_0_var(--mac-rim-top)] outline-none rtl:translate-x-1/2', className)} {...props}>
    {asChild ? children : <>{children}{showCloseButton && <Primitive.Close aria-label={i18n.t('common.close')} className="quiet-control absolute end-4 top-4 flex h-8 w-8 items-center justify-center text-app-text-secondary hover:text-app-text"><X className="h-4 w-4" aria-hidden="true" /></Primitive.Close>}</>}
  </Primitive.Content></Primitive.Portal>;
});
export function DialogHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('flex shrink-0 flex-col gap-1.5 border-b border-app-border-subtle px-6 py-5 text-start', className)} {...props} />;
}
export function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-app-border-subtle bg-app-sidebar/35 px-6 py-4', className)} {...props} />;
}
export const DialogTitle = forwardRef<ElementRef<typeof Primitive.Title>, ComponentPropsWithoutRef<typeof Primitive.Title>>(function DialogTitle({ className, ...props }, ref) {
  return <Primitive.Title ref={ref} className={cx('pe-8 text-base font-semibold leading-6 tracking-tight text-app-text', className)} {...props} />;
});
export const DialogDescription = forwardRef<ElementRef<typeof Primitive.Description>, ComponentPropsWithoutRef<typeof Primitive.Description>>(function DialogDescription({ className, ...props }, ref) {
  return <Primitive.Description ref={ref} className={cx('text-sm leading-5 text-app-text-secondary', className)} {...props} />;
});
