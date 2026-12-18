import { sanitizeDisplayName } from '../../utils/displayName';
import {useTranslation} from 'react-i18next';
import { useRef, useState, useCallback, useEffect, useMemo, type RefObject } from 'react';
import { useVirtualizer, type VirtualItem } from '@tanstack/react-virtual';
import { DownloadCloud, Folder, FolderOpen, HardDrive, Trash2, Pencil, CheckSquare, X, Check, FolderInput, MoreVertical, Eye, Link, Copy, Pin, PinOff } from 'lucide-react';
import { FileTypeIcon } from '../shared/FileTypeIcon';
import { renameKind } from '../../services/fileIdentity';
import { ActionPopover, ActionItem } from './ActionPopover';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '../ui/Sheet';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '../ui/DropdownMenu';
import { TelegramFile, TelegramFolder } from '../../types';
import i18n from '../../i18n';

interface TouchFileListProps {
  files: TelegramFile[];
  isLoading: boolean;
  onDownload: (file: TelegramFile) => void;
  onDelete: (file: TelegramFile) => void;
  onPreview: (file: TelegramFile) => void;
  onRename: (file: TelegramFile) => void;
  selectedIds: number[];
  onToggleSelection: (id: number) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onBulkDelete: () => void;
  onBulkDownload: () => void;
  onBulkMove: (targetFolderId: number | null) => void;
  onBulkShare?: () => void;
  onShare?: (file: TelegramFile) => void;
  onCopyTelegramLink?: (file: TelegramFile) => void;
  onKeepOffline?: (file: TelegramFile) => void;
  onRemoveOffline?: (file: TelegramFile) => void;
  folders: TelegramFolder[];
  activeFolderId: number | null;
  scrollElementRef: RefObject<HTMLElement | null>;
  disableVirtualization?: boolean;
}

export function TouchFileList({ files, isLoading, onDownload, onDelete, onPreview, onRename, selectedIds, onToggleSelection, onSelectAll, onClearSelection, onBulkDelete, onBulkDownload, onBulkMove, onBulkShare, onShare, onCopyTelegramLink, onKeepOffline, onRemoveOffline, folders, activeFolderId, scrollElementRef, disableVirtualization = false }: TouchFileListProps) {
    useTranslation();
  const [selectionMode, setSelectionMode] = useState(false);
  const [showMovePicker, setShowMovePicker] = useState(false);
  const [actionMenuFile, setActionMenuFile] = useState<TelegramFile | null>(null);
  const isSelectionActive = selectionMode || selectedIds.length > 0;

  // Long-press detection refs
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const LONG_PRESS_DURATION = 500;
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const dateFormatter = useMemo(() => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }), [i18n.language]);
  useEffect(() => () => {
    clearTimeout(longPressTimerRef.current ?? undefined);
  }, []);

  useEffect(() => {
    const updateScrollMargin = () => {
      const list = listRef.current;
      const scrollElement = scrollElementRef.current;
      if (!list || !scrollElement) return;
      const listRect = list.getBoundingClientRect();
      const scrollRect = scrollElement.getBoundingClientRect();
      setScrollMargin(listRect.top - scrollRect.top + scrollElement.scrollTop);
    };
    updateScrollMargin();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateScrollMargin);
    if (listRef.current) {
      observer?.observe(listRef.current);
      if (listRef.current.parentElement) observer?.observe(listRef.current.parentElement);
    }
    if (scrollElementRef.current) observer?.observe(scrollElementRef.current);
    window.addEventListener('resize', updateScrollMargin);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateScrollMargin);
    };
  }, [files.length, isSelectionActive, scrollElementRef]);

  const rowVirtualizer = useVirtualizer({
    enabled: !disableVirtualization,
    count: files.length,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: () => 72,
    overscan: 10,
    gap: 0,
    getItemKey: index => files[index]?.id ?? index,
    scrollMargin,
  });

  // Long-press handlers — defined BEFORE any early returns to satisfy Rules of Hooks.
  // On Android, long-press opens the action popover (file options menu).
  const handlePointerDown = useCallback((e: React.PointerEvent, file: TelegramFile) => {
    if (isSelectionActive) return;
    longPressFiredRef.current = false;
    longPressPosRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      // Haptic feedback — short vibration pulse (Web Vibration API, supported in Android WebView)
      navigator.vibrate?.(15);
      setActionMenuFile(file);
    }, LONG_PRESS_DURATION);
  }, [isSelectionActive]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!longPressPosRef.current || !longPressTimerRef.current) return;
    const dx = Math.abs(e.clientX - longPressPosRef.current.x);
    const dy = Math.abs(e.clientY - longPressPosRef.current.y);
    if (dx > 10 || dy > 10) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
      longPressPosRef.current = null;
    }
  }, []);

  const handlePointerUp = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressPosRef.current = null;
  }, []);

  // Build action items for a file's popover menu
  const buildFileActions = useCallback((file: TelegramFile): ActionItem[] => {
    const actions: ActionItem[] = [
      {
        label: 'Preview',
        icon: <Eye className="w-4 h-4" />,
        onClick: () => onPreview(file),
      },
      {
        label: 'Download',
        icon: <DownloadCloud className="w-4 h-4" />,
        onClick: () => onDownload(file),
      },
    ];
    if (renameKind(file)) actions.push({ label: 'Rename', icon: <Pencil className="w-4 h-4" />, onClick: () => onRename(file) });
    if (file.type !== 'folder' && onKeepOffline) {
      actions.push({
        label: 'Keep offline',
        icon: <Pin className="w-4 h-4" />,
        onClick: () => onKeepOffline(file),
      });
    }
    if (file.type !== 'folder' && file.offline_available && onRemoveOffline) {
      actions.push({
        label: 'Remove offline copy',
        icon: <PinOff className="w-4 h-4" />,
        onClick: () => onRemoveOffline(file),
      });
    }
    if (file.type !== 'folder' && onShare) {
      actions.push({
        label: 'Share Link',
        icon: <Link className="w-4 h-4" />,
        onClick: () => onShare(file),
      });
    }
    // Telegram native t.me link (only for files in public channels with a username)
    if (file.type !== 'folder' && onCopyTelegramLink) {
      const folder = folders.find(f => f.id === file.folder_id) || folders.find(f => f.id === activeFolderId);
      const username = folder?.username || (folder as any)?.chat?.username || (folder as any)?.channel?.username;
      if (username) {
        actions.push({
          label: 'Copy Telegram Link',
          icon: <Copy className="w-4 h-4" />,
          onClick: () => onCopyTelegramLink(file),
        });
      }
    }
    actions.push({
      label: 'Delete',
      icon: <Trash2 className="w-4 h-4" />,
      onClick: () => onDelete(file),
      destructive: true,
    });
    return actions;
  }, [onPreview, onDownload, onRename, onDelete, onShare, onCopyTelegramLink, onKeepOffline, onRemoveOffline, folders, activeFolderId]);

  const renderFileRow = (file: TelegramFile, index: number, virtualRow?: VirtualItem) => {
    const isSelected = selectedIdSet.has(file.id);
    const createdAt = file.created_at ? Date.parse(file.created_at) : Number.NaN;
    const createdDate = Number.isFinite(createdAt) ? dateFormatter.format(createdAt) : '—';
    return (
      <div
        key={file.id}
        data-index={virtualRow ? index : undefined}
        ref={virtualRow ? rowVirtualizer.measureElement : undefined}
        onPointerDown={(e) => handlePointerDown(e, file)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={virtualRow ? {
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          transform: `translateY(${virtualRow.start - scrollMargin}px)`,
        } : undefined}
        className={`mb-2 flex min-h-[70px] items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-app-text shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${isSelected ? 'border-app-accent bg-app-selected' : 'border-app-border-subtle bg-app-surface'}`}
      >
        <button type="button" aria-pressed={isSelectionActive ? isSelected : undefined} onClick={() => {
          if (longPressFiredRef.current) {
            longPressFiredRef.current = false;
            return;
          }
          if (isSelectionActive) onToggleSelection(file.id);
          else onPreview(file);
        }} className="quiet-control flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1 text-start focus-visible:outline-2 focus-visible:outline-app-accent">
          {isSelectionActive && (
            <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
              isSelected
                ? 'bg-app-accent border-app-accent text-app-accent-contrast'
                : 'border-app-border-strong bg-transparent'
            }`}>
              {isSelected && <Check className="w-3.5 h-3.5" />}
            </span>
          )}
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-app-surface-sunken ring-1 ring-inset ring-app-border-subtle" aria-hidden="true">
            <FileTypeIcon filename={file.name} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium leading-snug"><bdi dir="auto">{sanitizeDisplayName(file.name)}</bdi></span>
            <span className="mt-1 flex min-w-0 items-center gap-2 text-xs text-app-text-secondary">
              <span className="shrink-0 font-mono">{file.sizeStr}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{createdDate}</span>
            </span>
          </span>
        </button>

        {!isSelectionActive && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setActionMenuFile(file);
            }}
            type="button"
            className="quiet-control flex min-h-11 min-w-11 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-hover hover:text-app-text focus-visible:outline-2 focus-visible:outline-app-accent"
            aria-label={i18n.t('common.action_name', { action: i18n.t('ui_copy.file_actions'), name: sanitizeDisplayName(file.name) })}
          >
            <MoreVertical className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      {isLoading && (
        <div className="flex flex-col items-center justify-center py-16 space-y-3 text-center">
          <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-telegram-primary"></div>
          <p className="text-sm text-app-text-secondary">{i18n.t('common.loading')}</p>
        </div>
      )}

      {!isLoading && files.length === 0 && (
        <div className="flex flex-col items-center justify-center space-y-3 px-4 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-container border border-app-border bg-app-surface text-app-accent">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h4 className="text-app-title font-semibold text-app-text">{i18n.t('transfer_copy.folder_empty')}</h4>
          <p className="max-w-xs text-metadata leading-relaxed text-app-text-secondary">
            {i18n.t('first_file_guide.upload_description')}
          </p>
        </div>
      )}

      {!isLoading && files.length > 0 && (
        <>
          {/* Selection mode toggle & batch action bar */}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                if (isSelectionActive) {
                  onClearSelection();
                }
                setSelectionMode(!selectionMode);
              }}
              className={`quiet-control flex min-h-11 items-center gap-1.5 px-3 text-xs font-medium ${isSelectionActive ? 'bg-app-selected text-app-accent' : 'text-app-text-secondary hover:bg-app-hover'}`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {isSelectionActive ? i18n.t('files.items_selected', { count: selectedIds.length }) : i18n.t('ui_copy.select')}
            </button>
            {isSelectionActive && (
              <>
                <button
                  onClick={onSelectAll}
                  className="quiet-control flex min-h-11 items-center gap-1 border border-app-border px-2.5 text-xs font-medium text-app-text-secondary hover:bg-app-hover"
                >
                  <Check className="w-3 h-3" />
                  {i18n.t("common.all")}
                </button>
                <button
                  onClick={onClearSelection}
                  className="quiet-control flex min-h-11 items-center gap-1 border border-app-border px-2.5 text-xs font-medium text-app-text-secondary hover:bg-app-hover"
                >
                  <X className="w-3 h-3" />
                  {i18n.t("files.clear_selection")}
                </button>
              </>
            )}
          </div>

          {/* Batch action bar - visible when items are selected */}
          {isSelectionActive && selectedIds.length > 0 && (
            <div className="sticky top-0 z-10 mb-2 flex items-center justify-between gap-2 border-b border-app-border bg-app-surface py-2">
              <span className="text-sm text-app-text-secondary">{i18n.t('files.items_selected', { count: selectedIds.length })}</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><button type="button" className="quiet-control flex min-h-11 items-center gap-2 border border-app-border px-3 text-sm" aria-label={i18n.t('ui_copy.file_actions')}><MoreVertical className="h-4 w-4" />{i18n.t('ui_copy.file_actions')}</button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={onBulkDownload}><DownloadCloud className="h-4 w-4" />{i18n.t('files.download')}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setShowMovePicker(true)}><FolderInput className="h-4 w-4" />{i18n.t('files.move')}</DropdownMenuItem>
                  {onBulkShare && <DropdownMenuItem onSelect={onBulkShare}><Link className="h-4 w-4" />{i18n.t('files.share')}</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={onBulkDelete} className="text-app-danger"><Trash2 className="h-4 w-4" />{i18n.t('files.delete')}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* Move-to-folder picker modal */}
          <Sheet open={showMovePicker} onOpenChange={setShowMovePicker}>
            <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
              <SheetHeader><SheetTitle>{i18n.t('files.move_to_folder')}</SheetTitle><SheetDescription className="sr-only">{i18n.t('files.move_to_folder')}</SheetDescription></SheetHeader>
                <div className="min-h-0 flex-1 space-y-1 p-4">
                  <button
                    type="button"
                    onClick={() => { onBulkMove(null); setShowMovePicker(false); }}
                    className={`quiet-control flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3 text-start text-ui font-medium ${
                      activeFolderId === null
                        ? 'bg-app-selected text-app-accent'
                        : 'text-app-text-secondary hover:text-app-text'
                    }`}
                  >
                    <HardDrive className="h-4 w-4 shrink-0 text-app-accent" aria-hidden="true" />
                    {i18n.t('common.saved_messages')}
                  </button>
                  {folders
                    .filter(f => f.id !== activeFolderId)
                    .map(folder => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => { onBulkMove(folder.id); setShowMovePicker(false); }}
                        className="quiet-control flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3 text-start text-ui font-medium text-app-text-secondary hover:text-app-text"
                      >
                        <Folder className="h-4 w-4 shrink-0 text-app-text-tertiary" aria-hidden="true" />
                        <span className="truncate"><bdi dir="auto">{sanitizeDisplayName(folder.name)}</bdi></span>
                      </button>
                    ))}
                  {folders.filter(f => f.id !== activeFolderId).length === 0 && (
                    <p className="py-4 text-center text-metadata text-app-text-tertiary">{i18n.t('files.no_other_folders')}</p>
                  )}
                </div>
            </SheetContent>
          </Sheet>

          {/* Flat touch rows retain virtualized scrolling and long-press actions. */}
          <div
            ref={listRef}
            className="relative"
            style={disableVirtualization ? undefined : { height: `${rowVirtualizer.getTotalSize()}px` }}
          >
            {disableVirtualization
              ? files.map((file, index) => renderFileRow(file, index))
              : rowVirtualizer.getVirtualItems().map((virtualRow) =>
                renderFileRow(files[virtualRow.index], virtualRow.index, virtualRow))}
          </div>
        </>
      )}

      {/* Action popover for file operations */}
      {actionMenuFile && (
        <ActionPopover
          title={actionMenuFile.name}
          actions={buildFileActions(actionMenuFile)}
          onClose={() => setActionMenuFile(null)}
        />
      )}
    </>
  );
}
