import { forwardRef, type ComponentPropsWithoutRef, type ElementRef, type HTMLAttributes } from 'react';
import { Command as Primitive } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, type Dialog as DialogType } from './Dialog';
import i18n from '../../i18n';
import { cx } from './cx';

export const Command = forwardRef<ElementRef<typeof Primitive>, ComponentPropsWithoutRef<typeof Primitive>>(function Command({ className, ...props }, ref) {
  return <Primitive ref={ref} className={cx('flex h-full w-full flex-col overflow-hidden bg-app-surface text-app-text', className)} {...props} />;
});
export function CommandDialog({ children, title = i18n.t('common.search_placeholder'), ...props }: ComponentPropsWithoutRef<typeof DialogType> & { title?: string }) {
  return <Dialog {...props}><DialogContent className="max-w-xl p-0" showCloseButton={false}><DialogTitle className="sr-only">{title}</DialogTitle>{children}</DialogContent></Dialog>;
}
export const CommandInput = forwardRef<ElementRef<typeof Primitive.Input>, ComponentPropsWithoutRef<typeof Primitive.Input>>(function CommandInput({ className, ...props }, ref) {
  return <div className="flex shrink-0 items-center gap-3 border-b border-app-border-subtle px-4"><Search className="h-4 w-4 shrink-0 text-app-text-secondary" aria-hidden="true" /><Primitive.Input ref={ref} className={cx('h-12 w-full bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-tertiary disabled:opacity-45', className)} {...props} /></div>;
});
export const CommandList = forwardRef<ElementRef<typeof Primitive.List>, ComponentPropsWithoutRef<typeof Primitive.List>>(function CommandList({ className, ...props }, ref) {
  return <Primitive.List ref={ref} className={cx('max-h-[min(400px,60dvh)] overflow-y-auto p-1.5', className)} {...props} />;
});
export const CommandEmpty = forwardRef<ElementRef<typeof Primitive.Empty>, ComponentPropsWithoutRef<typeof Primitive.Empty>>(function CommandEmpty({ className, ...props }, ref) {
  return <Primitive.Empty ref={ref} className={cx('px-4 py-8 text-center text-sm text-app-text-secondary', className)} {...props} />;
});
export const CommandGroup = forwardRef<ElementRef<typeof Primitive.Group>, ComponentPropsWithoutRef<typeof Primitive.Group>>(function CommandGroup({ className, ...props }, ref) {
  return <Primitive.Group ref={ref} className={cx('overflow-hidden py-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-app-text-secondary', className)} {...props} />;
});
export const CommandItem = forwardRef<ElementRef<typeof Primitive.Item>, ComponentPropsWithoutRef<typeof Primitive.Item>>(function CommandItem({ className, ...props }, ref) {
  return <Primitive.Item ref={ref} className={cx('relative flex min-h-10 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-sm outline-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-45 data-[selected=true]:bg-app-hover [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 [&_svg]:text-app-text-secondary', className)} {...props} />;
});
export const CommandSeparator = forwardRef<ElementRef<typeof Primitive.Separator>, ComponentPropsWithoutRef<typeof Primitive.Separator>>(function CommandSeparator({ className, ...props }, ref) {
  return <Primitive.Separator ref={ref} className={cx('my-1 h-px bg-app-border-subtle', className)} {...props} />;
});
export function CommandShortcut({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx('ms-auto font-mono text-xs text-app-text-tertiary', className)} {...props} />;
}
