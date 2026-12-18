import { type ComponentProps } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { cx } from './cx';

export function ResizablePanelGroup({ className, ...props }: ComponentProps<typeof Group>) {
  return <Group className={cx('h-full w-full', className)} {...props} />;
}
export const ResizablePanel = Panel;
export function ResizableHandle({ className, ...props }: ComponentProps<typeof Separator>) {
  return <Separator className={cx('relative w-px bg-app-border-subtle outline-none data-[separator=hover]:bg-app-accent data-[separator=active]:bg-app-accent focus-visible:bg-app-accent', className)} {...props} />;
}
