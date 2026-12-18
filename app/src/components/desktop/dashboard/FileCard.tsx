import { sanitizeDisplayName } from '../../../utils/displayName';
import {useTranslation} from 'react-i18next';
import { sourceFolder } from '../../../services/fileIdentity';
import { useCallback, useState, useEffect, useSyncExternalStore } from 'react';
import { Folder, Eye, MoreHorizontal, Check, Star, Pin } from 'lucide-react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { TelegramFile } from '../../../types';
import { forgetThumbnail, getCachedThumbnail, loadThumbnail, subscribeImageCache, imageCacheVersion } from '../../../services/imagePreviewCache';
import { FileTypeIcon } from '../../shared/FileTypeIcon';
import { useVideoMetadata } from '../../../hooks/useVideoMetadata';
import { useCachedVariants } from '../../../hooks/useCachedVariants';
import { VideoMetaBadge } from '../../shared/VideoMetaBadge';
import { Skeleton } from '../../ui';
import { EncryptionBadge } from '../../shared/EncryptionBadge';
import { describeFileActions } from './fileActionDescriptors';
import { Checkbox } from '../../ui/Checkbox';

interface FileCardProps {
    file: TelegramFile;
    onPreview?: () => void;
    onDoubleClick?: (e: React.MouseEvent) => void;
    isSelected: boolean;
    onClick?: (e: React.MouseEvent) => void;
    onContextMenu?: (e: React.MouseEvent) => void;
    activeFolderId?: number | null;
    height?: number;
    onToggleSelection?: () => void;
    selectedIds?: number[];
    disableDrag?: boolean;
}

// Check if file is an image type that can have a thumbnail
function hasThumbnail(filename: string): boolean {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'].includes(ext);
}


export function FileCard({ file, onPreview, onDoubleClick, isSelected, onClick, onContextMenu, activeFolderId, height, onToggleSelection, selectedIds, disableDrag = false }: FileCardProps) {
    const { t } = useTranslation();
    const name = sanitizeDisplayName(file.name);
    const sourceFolderId = sourceFolder(file, activeFolderId ?? null);
    const thumbnailVersion = useSyncExternalStore(subscribeImageCache, imageCacheVersion, imageCacheVersion);
    const actions = describeFileActions(file);
    const { isFolder } = actions;
    const [thumbnailState, setThumbnail] = useState<{ file: TelegramFile; sourceFolderId: number | null; version: number; src: string } | null>(null);
    const cachedImage = thumbnailState && thumbnailState.file === file && thumbnailState.sourceFolderId === sourceFolderId && thumbnailState.version === thumbnailVersion ? thumbnailState.src : null;
    const canLoadPreview = !file.encryption_state || file.encryption_state === 'plain' || file.encryption_state === 'encrypted_unlocked';
    const thumbnail = file.is_multipart || !canLoadPreview ? null : cachedImage;
    const showParts = file.is_multipart && file.part_count
        && (file.encryption_state === 'plain' || file.encryption_state === 'encrypted_unlocked');
    const previewName = file.is_multipart ? '' : file.name;
    const [thumbnailLoading, setThumbnailLoading] = useState(false);
    const [thumbnailReady, setThumbnailReady] = useState(false);
    const fileIds = selectedIds?.includes(file.id) ? selectedIds : [file.id];
    const {
        attributes,
        listeners,
        setNodeRef: setDraggableNodeRef,
        isDragging,
    } = useDraggable({
        id: `telegram-file-${file.folder_id ?? 'home'}-${file.id}`,
        disabled: isFolder || disableDrag,
        data: { kind: 'telegram-files', fileIds, label: name },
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

    // Lazy load thumbnail for image files
    useEffect(() => {
        if (isFolder || file.is_multipart || !canLoadPreview || !hasThumbnail(file.name)) return;

        let cancelled = false;
        const cached = getCachedThumbnail(file.id, sourceFolderId);
        setThumbnail(cached ? { file, sourceFolderId, version: thumbnailVersion, src: cached } : null);
        setThumbnailLoading(!cached);
        setThumbnailReady(Boolean(cached));

        loadThumbnail(file.id, sourceFolderId).then((result) => {
            if (!cancelled && result) {
                if (result !== cached) setThumbnailReady(false);
                setThumbnail({ file, sourceFolderId, version: thumbnailVersion, src: result });
            }
        }).catch(() => {
            // Silently fail - will show icon instead
        }).finally(() => {
            if (!cancelled) setThumbnailLoading(false);
        });

        return () => { cancelled = true; };
    }, [file, sourceFolderId, isFolder, thumbnailVersion, canLoadPreview]);

    return (
        <div
            ref={setNodeRef}
            data-file-card
            data-selected={isSelected ? 'true' : undefined}
            className={`mac-file-card group relative flex min-w-0 cursor-pointer flex-col overflow-hidden p-1.5 text-app-text ${isFileDragOver ? 'ring-2 ring-app-accent' : ''}`}
            style={{ height: height ? `${height}px` : undefined, aspectRatio: height ? undefined : '4/3', opacity: isDragging ? 0.45 : undefined }}
            {...(!isFolder && !disableDrag ? attributes : undefined)}
            {...(!isFolder && !disableDrag ? listeners : undefined)}
            tabIndex={0}
            role="group"
            aria-label={name}
            onKeyDown={event => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                    event.preventDefault();
                    const bounds = event.currentTarget.getBoundingClientRect();
                    event.currentTarget.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: bounds.left + 16, clientY: bounds.top + 16 }));
                } else if (!isFolder && event.key !== 'Enter') listeners?.onKeyDown?.(event);
            }}
            onContextMenu={onContextMenu}
            onClick={onClick}
            onDoubleClick={onDoubleClick}
        >
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-[10px] bg-app-surface-sunken ring-1 ring-inset ring-app-border-subtle">
                {thumbnail ? (
                    <>
                        {!thumbnailReady && <Skeleton className="absolute inset-0 rounded-none" />}
                        <img
                            src={thumbnail}
                            alt={name}
                            loading="lazy"
                            decoding="async"
                            className={`h-full w-full object-contain transition-opacity duration-150 motion-reduce:transition-none ${thumbnailReady ? 'opacity-100' : 'opacity-0'}`}
                            onLoad={() => setThumbnailReady(true)}
                            onError={() => {
                                forgetThumbnail(file.id, sourceFolderId);
                                setThumbnail(null);
                                setThumbnailReady(false);
                            }}
                        />
                    </>
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center p-4">
                        {isFolder ? <Folder className="h-12 w-12 text-app-text-secondary" strokeWidth={1.5} aria-hidden="true" />
                            : thumbnailLoading && hasThumbnail(file.name) ? <Skeleton className="h-12 w-12" />
                                : <FileTypeIcon filename={file.name} size="lg" className="h-12 w-12" />}
                    </div>
                )}
                <div className="absolute start-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-app-surface/90 shadow-xs ring-1 ring-app-border-subtle backdrop-blur-md" onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}>
                    <Checkbox
                        checked={isSelected}
                        className="quiet-control"
                        disabled={!onToggleSelection}
                        aria-label={t('common.action_name', { action: t(isSelected ? 'files.deselect' : 'files.select'), name })}
                        onCheckedChange={() => onToggleSelection?.()}
                    />
                </div>
            </div>
            <div className="min-w-0 shrink-0 px-1 pt-2 pb-1">
                <div className="flex min-w-0 items-center gap-1">
                    <h2 className="min-w-0 flex-1 truncate text-ui font-medium" title={name}><bdi dir="auto">{name}</bdi></h2>
                    {file.is_favorite && <Star className="h-3 w-3 shrink-0 fill-current text-app-text-secondary" aria-label={t('common.favorites')} />}
                    {file.is_pinned && <Pin className="h-3 w-3 shrink-0 text-app-text-secondary" aria-label={t('common.pinned')} />}
                    {onPreview && (
                        <button type="button" aria-label={t('common.action_name', { action: t(isFolder ? 'files.open' : 'files.preview'), name })} title={t(isFolder ? 'files.open' : 'files.preview')} onClick={event => { event.stopPropagation(); onPreview(); }} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()} className="quiet-control flex h-7 w-7 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-surface hover:text-app-text">
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                    )}
                    {onContextMenu && (
                        <button type="button" aria-label={t('workspace.file_actions', { name })} aria-haspopup="menu" onClick={onContextMenu} onDoubleClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()} className="quiet-control flex h-7 w-7 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-surface hover:text-app-text">
                            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                        </button>
                    )}
                </div>
                <div className="flex min-h-5 min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-app-text-secondary">
                    <span className="font-mono tabular-nums">{file.is_multipart && !showParts ? 'TDMP1' : file.sizeStr}</span>
                    <EncryptionBadge state={file.encryption_state ?? 'plain'} className="shrink-0" />
                    {showParts ? <span>{t('files.multipart_count', { count: file.part_count })}</span> : null}
                    {!file.is_multipart && <VideoMetaBadge metadata={videoMeta} isLoading={videoMetaLoading} />}
                    {!file.is_multipart && cachedQualities.map(quality => (
                        <span key={quality} className="inline-flex items-center gap-0.5"><Check className="h-2.5 w-2.5" aria-hidden="true" />{quality}</span>
                    ))}
                </div>
            </div>
        </div>
    )
}
