import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import * as Primitive from '@radix-ui/react-popover';
import { cx } from './cx';

export const Popover = Primitive.Root;
export const PopoverTrigger = Primitive.Trigger;
export const PopoverAnchor = Primitive.Anchor;
export const PopoverClose = Primitive.Close;
export const PopoverContent = forwardRef<ElementRef<typeof Primitive.Content>, ComponentPropsWithoutRef<typeof Primitive.Content>>(function PopoverContent({ className, align = 'start', sideOffset = 6, ...props }, ref) {
  return <Primitive.Portal><Primitive.Content ref={ref} align={align} sideOffset={sideOffset} className={cx('z-[220] w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-app-border bg-app-surface-raised/95 p-4 text-app-text shadow-[var(--shadow-floating),inset_0_1px_0_var(--mac-rim-top)] backdrop-blur-xl outline-none', className)} {...props} /></Primitive.Portal>;
});
