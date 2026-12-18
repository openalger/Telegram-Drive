import type { ReactNode } from 'react';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '../../ui/Resizable';
import i18n from '../../../i18n';

export function FileStageLayout({ children, inspector }: { children: ReactNode; inspector?: ReactNode }) {
  return <ResizablePanelGroup orientation="horizontal" id="file-stage" className="min-h-0 min-w-0 flex-1">
    <ResizablePanel id="files-stage" minSize="45%" className="flex h-full min-h-0 min-w-0">{children}</ResizablePanel>
    {inspector && <><ResizableHandle aria-label={i18n.t('files.details')} /><ResizablePanel id="file-details" defaultSize="300px" minSize="260px" maxSize="40%" groupResizeBehavior="preserve-pixel-size" className="flex h-full min-h-0 min-w-0">{inspector}</ResizablePanel></>}
  </ResizablePanelGroup>;
}
