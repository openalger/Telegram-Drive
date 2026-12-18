import { sanitizeDisplayName } from '../../../utils/displayName';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, Folder, MoreHorizontal, Check, Star, Pin } from 'lucide-react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { TelegramFile } from '../../../types';
import { FileTypeIcon } from '../../shared/FileTypeIcon';
import { useVideoMetadata } from '../../../hooks/useVideoMetadata';
import { useCachedVariants } from '../../../hooks/useCachedVariants';
import { VideoMetaBadge } from '../../shared/VideoMetaBadge';
import { EncryptionBadge } from '../../shared/EncryptionBadge';
import { describeFileActions } from './fileActionDescriptors';
import { sourceFolder } from '../../../services/fileIdentity';
import { Checkbox } from '../../ui/Checkbox';


interface FileListItemProps {
    file: TelegramFile;
    selectedIds: number[];
    onFileClick: (e: React.MouseEvent, file: TelegramFile) => void;
    onFileDoubleClick?: (file: TelegramFile) => void;
    onPreview?: (file: TelegramFile) => void;
    handleContextMenu: (e: React.MouseEvent, file: TelegramFile) => void;
    disableDrag?: boolean;
    activeFolderId?: number | null;
    onToggleSelection?: () => void;
    rowIndex?: number;
}

export function FileListItem({
    file, selectedIds, onFileClick, onFileDoubleClick, onPreview, handleContextMenu, disableDrag = false, activeFolderId, onToggleSelection, rowIndex
}: FileListItemProps) {
    const { t, i18n } = useTranslation();
    const name = sanitizeDisplayName(file.name);
    const timestamp = Date.parse(file.created_at || '');
    const dateLabel = Number.isFinite(timestamp) ? new Date(timestamp).toLocaleDateString(i18n.resolvedLanguage, { month: 'short', day: 'numeric', year: 'numeric' }) : (file.created_at || '—');
    const { isFolder } = describeFileActions(file);
    const sourceFolderId = sourceFolder(file, activeFolderId ?? null);
    const showParts = file.is_multipart && file.part_count && (file.encryption_state === 'plain' || file.encryption_state === 'encrypted_unlocked');
    const previewName = file.is_multipart ? '' : file.name;
    const fileIds = selectedIds.includes(file.id) ? selectedIds : [file.id];
    const {
        attributes,
        listeners,
        setNodeRef: setDraggableNodeRef,
        isDragging,
    } = useDraggable({
        id: `telegram-file-${file.folder_id ?? 'home'}-${file.id}`,
        disabled: isFolder || disableDrag,
        data: { kind: 'telegram-files', fileIds, label: name },
        attributes: { role: 'row' },
    });
    const {
        setNodeRef: setDroppableNodeRef,
        isOver,
        active: dragActive,
    } = useDroppable({
        id: `content-folder-${file.id}`,
        disabled: !isFolder || disableDrag,
        data: { kind: 'content-folder', folderId: file.id },
    });
    const setNodeRef = useCallback((node: HTMLDivElement | null) => {
        setDraggableNodeRef(node);
        setDroppableNodeRef(node);
    }, [setDraggableNodeRef, setDroppableNodeRef]);
    const isFileDragOver = isFolder && isOver && dragActive?.data.current?.kind === 'telegram-files';

    // Lazy video metadata badge (.mp4 only)
    const { data: videoMeta, isLoading: videoMetaLoading } = useVideoMetadata(
        file.id,
        sourceFolderId,
        previewName,
    );

    // Cached HLS variants
    const { data: cachedVariants } = useCachedVariants(
        file.id,
        sourceFolderId,
        previewName,
    );
    const cachedQualities = (cachedVariants || []).filter(v => v.available).map(v => v.quality);

    const isSelected = selectedIds.includes(file.id);
    return (
        <div
            ref={setNodeRef}
            data-file-row
            onClick={event => onFileClick(event, file)}
            onDoubleClick={event => { event.stopPropagation(); onFileDoubleClick?.(file); }}
            onContextMenu={event => handleContextMenu(event, file)}
            style={{ opacity: isDragging ? 0.45 : undefined }}
            {...(!isFolder && !disableDrag ? attributes : undefined)}
            {...(!isFolder && !disableDrag ? listeners : undefined)}
            tabIndex={0}
            onKeyDown={event => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                    event.preventDefault();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    event.currentTarget.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: bounds.left + 16, clientY: bounds.top + 16 }));
                } else if (!isFolder && event.key !== 'Enter') listeners?.onKeyDown?.(event);
            }}
            role="row"
            aria-rowindex={rowIndex}
            aria-label={name}
            data-selected={isSelected ? 'true' : undefined}
            className={`mac-file-row group grid h-12 cursor-pointer grid-cols-[2rem_minmax(0,1fr)_5rem] items-center gap-3 px-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-app-accent sm:grid-cols-[2rem_minmax(0,2fr)_5.5rem_8rem_5rem] ${isFileDragOver ? 'bg-app-selected ring-2 ring-inset ring-app-accent' : ''}`}
        >
            <div role="cell" className="flex h-full items-center justify-center" onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}>
                <Checkbox className="quiet-control" checked={isSelected} disabled={!onToggleSelection} onCheckedChange={() => onToggleSelection?.()} aria-label={t('common.action_name', { action: t(isSelected ? 'files.deselect' : 'files.select'), name })} />
            </div>
            <div role="cell" className="flex min-w-0 items-center gap-3 text-app-text">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-app-surface-sunken ring-1 ring-inset ring-app-border-subtle">
                    {isFolder ? <Folder className="h-4 w-4 text-app-accent" aria-hidden="true" /> : <FileTypeIcon filename={file.name} className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-1.5 text-ui font-medium">
                        <span className="min-w-0 truncate" title={name}><bdi dir="auto">{name}</bdi></span>
                        {file.is_favorite && <Star className="h-3 w-3 shrink-0 fill-current text-app-text-secondary" aria-label={t('common.favorites')} />}
                        {file.is_pinned && <Pin className="h-3 w-3 shrink-0 text-app-text-secondary" aria-label={t('common.pinned')} />}
                        <EncryptionBadge state={file.encryption_state ?? 'plain'} className="shrink-0" />
                        {!file.is_multipart && <VideoMetaBadge metadata={videoMeta} isLoading={videoMetaLoading} />}
                        {showParts ? <span className="truncate text-xs font-normal text-app-text-secondary">{t('files.multipart_count', { count: file.part_count })}</span> : null}
                        {!file.is_multipart && cachedQualities.map(quality => <span key={quality} className="hidden shrink-0 items-center gap-0.5 text-xs font-normal text-app-text-secondary lg:inline-flex"><Check className="h-2.5 w-2.5" aria-hidden="true" />{quality}</span>)}
                    </div>
                    <span className="block truncate font-mono text-xs tabular-nums text-app-text-secondary sm:hidden">{file.is_multipart && !showParts ? 'TDMP1' : file.sizeStr}</span>
                </div>
            </div>
            <div role="cell" className="hidden truncate text-end font-mono text-xs tabular-nums text-app-text-secondary sm:block">{file.is_multipart && !showParts ? 'TDMP1' : file.sizeStr}</div>
            <div role="cell" className="hidden truncate text-end text-xs tabular-nums text-app-text-secondary sm:block" title={file.created_at}>{dateLabel}</div>
            <div role="cell" className="flex items-center justify-end gap-1">
                {onPreview && (
                    <button type="button" onClick={event => { event.stopPropagation(); onPreview(file); }} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()} className="quiet-control flex h-8 w-8 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-surface hover:text-app-text" aria-label={t('common.action_name', { action: t(isFolder ? 'files.open' : 'files.preview'), name })} title={t(isFolder ? 'files.open' : 'files.preview')}>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                )}
                <button type="button" onClick={event => handleContextMenu(event, file)} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()} className="quiet-control flex h-8 w-8 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-surface hover:text-app-text" aria-label={t('workspace.file_actions', { name })} aria-haspopup="menu">
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}
