import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import * as Primitive from '@radix-ui/react-dropdown-menu';
import { Check, ChevronRight, Circle } from 'lucide-react';
import { cx } from './cx';

export function DropdownMenu(props: ComponentPropsWithoutRef<typeof Primitive.Root>) {
  return <Primitive.Root dir={typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'} {...props} />;
}
export const DropdownMenuTrigger = Primitive.Trigger;
export const DropdownMenuGroup = Primitive.Group;
export const DropdownMenuPortal = Primitive.Portal;
export const DropdownMenuSub = Primitive.Sub;
export const DropdownMenuRadioGroup = Primitive.RadioGroup;
const panel = 'z-[220] min-w-48 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-app-border bg-app-surface-raised/95 p-1.5 text-app-text shadow-[var(--shadow-floating),inset_0_1px_0_var(--mac-rim-top)] backdrop-blur-xl';
const item = 'relative flex min-h-8 cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 text-[13px] outline-none focus:bg-app-hover data-[disabled]:pointer-events-none data-[disabled]:opacity-45 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0';
export const DropdownMenuContent = forwardRef<ElementRef<typeof Primitive.Content>, ComponentPropsWithoutRef<typeof Primitive.Content>>(function DropdownMenuContent({ className, sideOffset = 6, ...props }, ref) {
  return <Primitive.Portal><Primitive.Content ref={ref} sideOffset={sideOffset} className={cx(panel, className)} {...props} /></Primitive.Portal>;
});
export const DropdownMenuItem = forwardRef<ElementRef<typeof Primitive.Item>, ComponentPropsWithoutRef<typeof Primitive.Item> & { inset?: boolean; variant?: 'default' | 'destructive' }>(function DropdownMenuItem({ className, inset, variant = 'default', ...props }, ref) {
  return <Primitive.Item ref={ref} className={cx(item, inset && 'ps-8', variant === 'destructive' && 'text-app-danger focus:bg-app-danger/10', className)} {...props} />;
});
export const DropdownMenuLabel = forwardRef<ElementRef<typeof Primitive.Label>, ComponentPropsWithoutRef<typeof Primitive.Label> & { inset?: boolean }>(function DropdownMenuLabel({ className, inset, ...props }, ref) {
  return <Primitive.Label ref={ref} className={cx('px-2.5 py-2 text-xs font-medium text-app-text-secondary', inset && 'ps-8', className)} {...props} />;
});
export const DropdownMenuSeparator = forwardRef<ElementRef<typeof Primitive.Separator>, ComponentPropsWithoutRef<typeof Primitive.Separator>>(function DropdownMenuSeparator({ className, ...props }, ref) {
  return <Primitive.Separator ref={ref} className={cx('-mx-1 my-1 h-px bg-app-border-subtle', className)} {...props} />;
});
export const DropdownMenuCheckboxItem = forwardRef<ElementRef<typeof Primitive.CheckboxItem>, ComponentPropsWithoutRef<typeof Primitive.CheckboxItem>>(function DropdownMenuCheckboxItem({ className, children, ...props }, ref) {
  return <Primitive.CheckboxItem ref={ref} className={cx(item, 'ps-8', className)} {...props}><span className="absolute start-2.5 flex h-4 w-4 items-center justify-center"><Primitive.ItemIndicator><Check className="h-4 w-4" /></Primitive.ItemIndicator></span>{children}</Primitive.CheckboxItem>;
});
export const DropdownMenuRadioItem = forwardRef<ElementRef<typeof Primitive.RadioItem>, ComponentPropsWithoutRef<typeof Primitive.RadioItem>>(function DropdownMenuRadioItem({ className, children, ...props }, ref) {
  return <Primitive.RadioItem ref={ref} className={cx(item, 'ps-8', className)} {...props}><span className="absolute start-2.5 flex h-4 w-4 items-center justify-center"><Primitive.ItemIndicator><Circle className="h-2 w-2 fill-current" /></Primitive.ItemIndicator></span>{children}</Primitive.RadioItem>;
});
export const DropdownMenuSubTrigger = forwardRef<ElementRef<typeof Primitive.SubTrigger>, ComponentPropsWithoutRef<typeof Primitive.SubTrigger>>(function DropdownMenuSubTrigger({ className, children, ...props }, ref) {
  return <Primitive.SubTrigger ref={ref} className={cx(item, 'data-[state=open]:bg-app-hover', className)} {...props}>{children}<ChevronRight className="ms-auto rtl:rotate-180" /></Primitive.SubTrigger>;
});
export const DropdownMenuSubContent = forwardRef<ElementRef<typeof Primitive.SubContent>, ComponentPropsWithoutRef<typeof Primitive.SubContent>>(function DropdownMenuSubContent({ className, ...props }, ref) {
  return <Primitive.SubContent ref={ref} className={cx(panel, className)} {...props} />;
});
