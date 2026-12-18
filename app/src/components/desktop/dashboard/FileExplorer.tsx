import { sourceFolder } from '../../../services/fileIdentity';
import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../context/SettingsContext';
import { FileCard } from './FileCard';
import { EmptyState } from './EmptyState';
import { TelegramFile, TelegramFolder } from '../../../types';
import { ContextMenu } from './ContextMenu';
import { FileListItem } from './FileListItem';
import { Skeleton } from '../../ui';
import { Checkbox } from '../../ui/Checkbox';

export type SortField = 'name' | 'size' | 'date';
export type SortDirection = 'asc' | 'desc';

const GRID_GAP = 16;
const MIN_CARD_WIDTH = 160;
const LIST_ROW_HEIGHT = 48;
const LIST_HEADER_HEIGHT = 40;

interface FileExplorerProps {
    files: TelegramFile[];
    loading: boolean;
    showEmptyFolder?: boolean;
    error: Error | null;
    viewMode: 'grid' | 'list';
    selectedIds: number[];
    activeFolderId: number | null;
    onFileClick: (e: React.MouseEvent, file: TelegramFile, orderedFiles: TelegramFile[]) => void;
    onDelete: (file: TelegramFile) => void;
    onDownload: (file: TelegramFile) => void;
    onPreview: (file: TelegramFile, orderedFiles?: TelegramFile[]) => void;
    onOpenFolder?: (file: TelegramFile) => void;
    onManualUpload: () => void;
    onToggleSelection: (id: number) => void;
    onSelectAll?: () => void;
    onShare?: (file: TelegramFile) => void;
    onRename?: (file: TelegramFile) => void;
    onFileMove?: (file: TelegramFile) => void;
    folders?: TelegramFolder[];
    cardScale: number;
    sortField: SortField;
    sortDirection: SortDirection;
    onSortChange: (field: SortField) => void;
    onToggleFavorite?: (file: TelegramFile) => void;
    onTogglePinned?: (file: TelegramFile) => void;
    syncProgress?: { active: boolean; count: number };
    selectionDisabled?: boolean;
}


function useGridColumns(containerRef: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
    const [columns, setColumns] = useState(4);
    const [containerWidth, setContainerWidth] = useState(800);

    useEffect(() => {
        if (!enabled || !containerRef.current) return;

        const updateColumns = () => {
            const el = containerRef.current;
            if (!el) return;
            // clientWidth includes padding — subtract it so card size
            // calculations match the actual grid content area.
            const cs = getComputedStyle(el);
            const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
            const width = el.clientWidth - padX;
            setContainerWidth(width > 0 ? width : 800);
            if (width < 640) setColumns(2);
            else if (width < 768) setColumns(3);
            else if (width < 1024) setColumns(4);
            else if (width < 1280) setColumns(5);
            else setColumns(6);
        };

        updateColumns();
        const observer = new ResizeObserver(updateColumns);
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, [containerRef, enabled]);

    return { columns, containerWidth };
}

export function FileExplorer({
    files, loading, showEmptyFolder = true, error, viewMode, selectedIds, activeFolderId,
    onFileClick, onDelete, onDownload, onPreview, onOpenFolder, onManualUpload, onToggleSelection, onSelectAll, onShare, onRename, onFileMove,
    folders, cardScale, sortField, sortDirection, onSortChange, onToggleFavorite, onTogglePinned, syncProgress, selectionDisabled = false
}: FileExplorerProps) {
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; file: TelegramFile } | null>(null);
    const { t } = useTranslation();
    const { settings } = useSettings();

    const parentRef = useRef<HTMLDivElement>(null);
    const { columns: baseColumns, containerWidth } = useGridColumns(parentRef, !loading && !error && files.length > 0);

    // Respect gallery zoom without squeezing filenames or metadata below a readable width.
    const desiredColumns = Math.max(1, Math.round(baseColumns / cardScale));
    const safeColumns = Math.max(1, Math.floor((containerWidth + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP)));
    const columns = Math.min(desiredColumns, safeColumns);

    const cardWidth = (containerWidth - (GRID_GAP * (columns - 1))) / columns;
    const cardHeight = Math.max(176, cardWidth * 0.68 + 72);
    const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

    const handleContextMenu = useCallback((e: React.MouseEvent, file: TelegramFile) => {
        e.preventDefault();
        e.stopPropagation();
        const anchor = e.currentTarget.getBoundingClientRect();
        if (e.currentTarget instanceof HTMLElement) e.currentTarget.focus();
        setContextMenu({
            x: e.clientX || anchor.left,
            y: e.clientY || anchor.bottom,
            file,
        });
    }, []);

    // Drop stale actions (and any decrypted name) when a vault lock or
    // inventory refresh removes the exact row that opened the menu.
    if (contextMenu && !files.includes(contextMenu.file)) setContextMenu(null);

    const sortedFiles = useMemo(() => {
        return [...files].sort((a, b) => {
            let comparison = 0;
            switch (sortField) {
                case 'name':
                    comparison = a.name.localeCompare(b.name, settings.language, { numeric: true, sensitivity: 'base' });
                    break;
                case 'size':
                    comparison = (a.size || 0) - (b.size || 0);
                    break;
                case 'date':
                    comparison = (a.created_at || '').localeCompare(b.created_at || '');
                    break;
            }
            return sortDirection === 'asc' ? comparison : -comparison;
        });
    }, [files, settings.language, sortField, sortDirection]);

    const handlePreviewRequest = useCallback((file: TelegramFile) => {
        if (file.type === 'folder') onOpenFolder?.(file);
        else onPreview(file, sortedFiles);
    }, [onOpenFolder, onPreview, sortedFiles]);


    const gridVirtualizer = useVirtualizer({
        count: Math.ceil(sortedFiles.length / columns),
        enabled: viewMode === 'grid',
        getScrollElement: () => parentRef.current,
        estimateSize: useCallback(() => cardHeight, [cardHeight]),
        overscan: 2,
        gap: GRID_GAP,
    });

    const listVirtualizer = useVirtualizer({
        count: sortedFiles.length,
        enabled: viewMode === 'list',
        getScrollElement: () => parentRef.current,
        estimateSize: () => LIST_ROW_HEIGHT,
        scrollMargin: LIST_HEADER_HEIGHT,
        overscan: 5,
    });

    useEffect(() => {
        if (!parentRef.current) return;
        parentRef.current.scrollTop = 0;
        if (viewMode === 'grid') gridVirtualizer.scrollToOffset(0);
        else listVirtualizer.scrollToOffset(0);
    }, [activeFolderId, viewMode, gridVirtualizer, listVirtualizer]);

    // Remeasure the grid virtualizer when columns or cardHeight changes to prevent overlapping
    useEffect(() => {
        gridVirtualizer.measure();
    }, [columns, cardHeight, gridVirtualizer]);

    const SortIcon = ({ field }: { field: SortField }) => {
        if (sortField !== field) return <ArrowUpDown className="h-3 w-3" aria-hidden="true" />;
        return sortDirection === 'asc'
            ? <ArrowUp className="h-3 w-3" aria-hidden="true" />
            : <ArrowDown className="h-3 w-3" aria-hidden="true" />;
    };

    if (loading || (!error && syncProgress?.active && files.length === 0)) {
        return (
            <div className="custom-scrollbar min-h-0 flex-1 overflow-hidden px-4 py-4 md:px-6" aria-label={t('common.loading')}>
                {viewMode === 'grid' ? (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
                        {Array.from({ length: 12 }, (_, index) => (
                            <div key={index} className="min-w-0">
                                <Skeleton className="aspect-[3/2] w-full rounded-md" />
                                <Skeleton className="mt-3 h-3 w-4/5" />
                                <Skeleton className="mt-2 h-3 w-2/5" />
                            </div>
                        ))}
                    </div>
                ) : (
                    <div>
                        {Array.from({ length: 10 }, (_, index) => (
                            <div key={index} className="flex h-12 items-center gap-3 border-b border-app-border-subtle px-2">
                                <Skeleton className="h-4 w-4" />
                                <Skeleton className="h-3 w-[min(22rem,55%)]" />
                                <Skeleton className="ms-auto h-3 w-16" />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    if (error) {
        return <div role="alert" className="flex flex-1 items-center justify-center p-6 text-ui text-app-danger">{t('workspace.error_operation')}</div>;
    }

    if (files.length === 0) {
        if (!showEmptyFolder) return null;
        return (
            <div className="flex-1 overflow-auto p-3">
                <EmptyState onUpload={onManualUpload} />
            </div>
        );
    }

    return (
        <div
            ref={parentRef}
            data-testid="file-explorer"
            className="custom-scrollbar min-h-0 min-w-0 flex-1 overflow-auto px-3 pb-4 pt-2 md:px-4"
        >
            {syncProgress?.active && syncProgress.count > 0 && (
                <span className="sr-only" role="status" aria-live="polite">
                    {t('common.loading')} {syncProgress.count.toLocaleString(settings.language)}
                </span>
            )}
            {viewMode === 'grid' ? (
                <>
                    <div
                        className="relative w-full"
                        style={{ height: `${gridVirtualizer.getTotalSize()}px` }}
                    >
                        {gridVirtualizer.getVirtualItems().map((virtualRow) => {
                            const row = sortedFiles.slice(virtualRow.index * columns, (virtualRow.index + 1) * columns);
                            return (
                                <div
                                    key={virtualRow.key}
                                    className="absolute start-0 top-0 grid w-full"
                                    style={{
                                        height: `${cardHeight}px`,
                                        transform: `translateY(${virtualRow.start}px)`,
                                        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                                        gap: `${GRID_GAP}px`,
                                    }}
                                >
                                    {row.map((file) => {
                                        return (
                                            <FileCard
                                                key={`${file.folder_id ?? 'home'}:${file.id}`}
                                                file={file}
                                                isSelected={selectedIdSet.has(file.id)}
                                                onClick={(e) => onFileClick(e, file, sortedFiles)}
                                                onDoubleClick={(e) => {
                                                    e.stopPropagation();
                                                    handlePreviewRequest(file);
                                                }}
                                                onContextMenu={(e) => handleContextMenu(e, file)}
                                                onPreview={() => handlePreviewRequest(file)}
                                                activeFolderId={sourceFolder(file, activeFolderId)}
                                                height={cardHeight}
                                                onToggleSelection={selectionDisabled ? undefined : () => onToggleSelection(file.id)}
                                                selectedIds={selectedIds}
                                                disableDrag={selectionDisabled}
                                            />
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>
                </>
            ) : (
                <div role="table" aria-label={t('common.files')} aria-rowcount={sortedFiles.length + 1} className="flex w-full min-w-0 flex-col">
                    <div role="row" className="sticky top-0 z-10 mb-1 grid h-9 grid-cols-[2rem_minmax(0,1fr)_5rem] items-center gap-3 border-b border-app-border-subtle bg-app-surface/95 px-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-app-text-tertiary backdrop-blur-md sm:grid-cols-[2rem_minmax(0,2fr)_5.5rem_8rem_5rem]">
                        <div role="columnheader" className="flex h-full items-center justify-center">
                            {onSelectAll && !selectionDisabled ? <Checkbox checked={selectedIds.length === sortedFiles.length ? true : selectedIds.length > 0 ? 'indeterminate' : false} onCheckedChange={onSelectAll} aria-label={t('workspace.select_all')} /> : <span className="sr-only">{t('files.select')}</span>}
                        </div>
                        <div role="columnheader" aria-sort={sortField === 'name' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}>
                            <button onClick={() => onSortChange('name')} className="quiet-control flex h-9 items-center gap-1.5 hover:text-app-text">
                                {t('common.name')} <SortIcon field="name" />
                            </button>
                        </div>
                        <div role="columnheader" aria-sort={sortField === 'size' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined} className="hidden sm:block">
                            <button onClick={() => onSortChange('size')} className="quiet-control flex h-9 w-full items-center justify-end gap-1.5 hover:text-app-text">
                                {t('common.size')} <SortIcon field="size" />
                            </button>
                        </div>
                        <div role="columnheader" aria-sort={sortField === 'date' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined} className="hidden sm:block">
                            <button onClick={() => onSortChange('date')} className="quiet-control flex h-9 w-full items-center justify-end gap-1.5 hover:text-app-text">
                                {t('common.date')} <SortIcon field="date" />
                            </button>
                        </div>
                        <span role="columnheader"><span className="sr-only">{t('common.actions')}</span></span>
                    </div>
                    <div role="rowgroup" className="relative w-full" style={{ height: `${listVirtualizer.getTotalSize()}px` }}>
                        {listVirtualizer.getVirtualItems().map((virtualItem) => {
                            const file = sortedFiles[virtualItem.index];
                            return (
                                <div
                                    key={`${file.folder_id ?? 'home'}:${file.id}`}
                                    role="presentation"
                                    className="absolute start-0 top-0 w-full"
                                    style={{ transform: `translateY(${virtualItem.start - LIST_HEADER_HEIGHT}px)` }}
                                >
                                    <FileListItem
                                        file={file}
                                        rowIndex={virtualItem.index + 2}
                                        selectedIds={selectedIds}
                                        onFileClick={(e, clickedFile) => onFileClick(e, clickedFile, sortedFiles)}
                                        onFileDoubleClick={handlePreviewRequest}
                                        onPreview={(clickedFile) => handlePreviewRequest(clickedFile)}
                                        handleContextMenu={handleContextMenu}
                                        activeFolderId={sourceFolder(file, activeFolderId)}
                                        onToggleSelection={selectionDisabled ? undefined : () => onToggleSelection(file.id)}
                                        disableDrag={selectionDisabled}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {contextMenu && (
                <ContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    file={contextMenu.file}
                    onClose={() => setContextMenu(null)}
                    onDownload={() => {
                        onDownload(contextMenu.file);
                        setContextMenu(null);
                    }}
                    onDelete={() => {
                        onDelete(contextMenu.file);
                        setContextMenu(null);
                    }}
                    onPreview={() => {
                        handlePreviewRequest(contextMenu.file);
                        setContextMenu(null);
                    }}
                    onShare={onShare ? () => {
                        onShare(contextMenu.file);
                        setContextMenu(null);
                    } : undefined}
                    onRename={onRename ? () => {
                        onRename(contextMenu.file);
                        setContextMenu(null);
                    } : undefined}
                    onMove={onFileMove ? () => {
                        onFileMove(contextMenu.file);
                        setContextMenu(null);
                    } : undefined}
                    folders={folders}
                    activeFolderId={activeFolderId}
                    onToggleFavorite={onToggleFavorite ? () => {
                        onToggleFavorite(contextMenu.file);
                        setContextMenu(null);
                    } : undefined}
                    onTogglePinned={onTogglePinned ? () => {
                        onTogglePinned(contextMenu.file);
                        setContextMenu(null);
                    } : undefined}
                />
            )}
        </div>
    )
}
