import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import * as Primitive from '@radix-ui/react-checkbox';
import { Check, Minus } from 'lucide-react';
import { cx } from './cx';

export const Checkbox = forwardRef<ElementRef<typeof Primitive.Root>, ComponentPropsWithoutRef<typeof Primitive.Root>>(function Checkbox({ className, checked, ...props }, ref) {
  return <Primitive.Root ref={ref} checked={checked} className={cx('flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-app-border-strong bg-app-surface text-app-accent-contrast disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:border-app-accent data-[state=checked]:bg-app-accent data-[state=indeterminate]:border-app-accent data-[state=indeterminate]:bg-app-accent', className)} {...props}><Primitive.Indicator>{checked === 'indeterminate' ? <Minus className="h-3 w-3" /> : <Check className="h-3 w-3" />}</Primitive.Indicator></Primitive.Root>;
});
