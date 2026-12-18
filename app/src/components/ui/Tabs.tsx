import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import * as Primitive from '@radix-ui/react-tabs';
import { cx } from './cx';

export const Tabs = Primitive.Root;
export const TabsList = forwardRef<ElementRef<typeof Primitive.List>, ComponentPropsWithoutRef<typeof Primitive.List>>(function TabsList({ className, ...props }, ref) {
  return <Primitive.List ref={ref} className={cx('inline-flex min-h-10 items-center gap-1 rounded-lg bg-app-sidebar p-1 text-app-text-secondary', className)} {...props} />;
});
export const TabsTrigger = forwardRef<ElementRef<typeof Primitive.Trigger>, ComponentPropsWithoutRef<typeof Primitive.Trigger>>(function TabsTrigger({ className, ...props }, ref) {
  return <Primitive.Trigger ref={ref} className={cx('quiet-control inline-flex min-h-8 cursor-pointer items-center justify-center gap-2 whitespace-nowrap px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-45 data-[state=active]:bg-app-surface data-[state=active]:text-app-text data-[state=active]:shadow-xs', className)} {...props} />;
});
export const TabsContent = forwardRef<ElementRef<typeof Primitive.Content>, ComponentPropsWithoutRef<typeof Primitive.Content>>(function TabsContent({ className, ...props }, ref) {
  return <Primitive.Content ref={ref} className={cx('min-h-0 min-w-0 outline-none', className)} {...props} />;
});
