import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  Download,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  Link,
  Pencil,
  Pin,
  Play,
  Shield,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TelegramFile, TelegramFolder } from '../../../types';
import { sanitizeDisplayName } from '../../../utils/displayName';
import { sourceFolder } from '../../../services/fileIdentity';
import { describeFileActions } from './fileActionDescriptors';
import { FileTypeIcon } from '../../shared/FileTypeIcon';
import { EncryptionBadge } from '../../shared/EncryptionBadge';
import { Button, IconButton } from '../../ui';
import { getCachedThumbnail, imageCacheVersion, loadThumbnail, subscribeImageCache } from '../../../services/imagePreviewCache';
import { requestFileOrganization } from '../../../services/workspace';

interface FileInspectorProps {
  file: TelegramFile | null;
  selectedCount: number;
  folders: TelegramFolder[];
  activeFolderId: number | null;
  onClose: () => void;
  onPreview: (file: TelegramFile) => void;
  onDownload: (file: TelegramFile) => void;
  onShare?: (file: TelegramFile) => void;
  onRename?: (file: TelegramFile) => void;
  onMove?: (file: TelegramFile) => void;
  onDelete: (file: TelegramFile) => void;
  onToggleFavorite?: (file: TelegramFile) => void;
  onTogglePinned?: (file: TelegramFile) => void;
  onBulkDownload: () => void;
  onBulkMove: () => void;
  onBulkShare: () => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
}

const THUMB_EXTS: Record<string, true> = {
  jpg: true, jpeg: true, png: true, gif: true, webp: true, bmp: true,
  mp4: true, mkv: true, webm: true, mov: true, avi: true, m4v: true,
};

export function FileInspector({
  file,
  selectedCount,
  folders,
  activeFolderId,
  onClose,
  onPreview,
  onDownload,
  onShare,
  onRename,
  onMove,
  onDelete,
  onToggleFavorite,
  onTogglePinned,
  onBulkDownload,
  onBulkMove,
  onBulkShare,
  onBulkDelete,
  onClearSelection,
}: FileInspectorProps) {
  const { t, i18n } = useTranslation();
  const thumbnailVersion = useSyncExternalStore(subscribeImageCache, imageCacheVersion, imageCacheVersion);
  const [thumbnailState, setThumbnail] = useState<{ file: TelegramFile; folderId: number | null; version: number; src: string } | null>(null);

  const fileFolderId = file ? sourceFolder(file, activeFolderId) : null;
  const canLoadPreview = !file?.encryption_state || file.encryption_state === 'plain' || file.encryption_state === 'encrypted_unlocked';
  const thumbnail = thumbnailState && canLoadPreview && thumbnailState.file === file && thumbnailState.folderId === fileFolderId && thumbnailState.version === thumbnailVersion ? thumbnailState.src : null;

  useEffect(() => {
    const ext = file?.name.split('.').pop()?.toLowerCase() || '';
    if (!file || file.type === 'folder' || file.is_multipart || !canLoadPreview || !THUMB_EXTS[ext]) {
      setThumbnail(null);
      return;
    }
    let cancelled = false;
    const cached = getCachedThumbnail(file.id, fileFolderId);
    setThumbnail(cached ? { file, folderId: fileFolderId, version: thumbnailVersion, src: cached } : null);
    if (!cached) {
      loadThumbnail(file.id, fileFolderId).then((result) => {
        if (!cancelled && result) setThumbnail({ file, folderId: fileFolderId, version: thumbnailVersion, src: result });
      }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [file, fileFolderId, thumbnailVersion, canLoadPreview]);

  const actions = file ? describeFileActions(file) : null;
  const folderName = fileFolderId === null
    ? t('common.saved_messages')
    : sanitizeDisplayName(folders.find(f => f.id === fileFolderId)?.name ?? t('common.folders'));

  const timestamp = file ? Date.parse(file.created_at || '') : NaN;
  const dateLabel = Number.isFinite(timestamp)
    ? new Date(timestamp).toLocaleString(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'short' })
    : (file?.created_at || '—');

  const fileName = file ? sanitizeDisplayName(file.name) : '';

  return (
    <aside
      aria-label={t('activity.details')}
      className="flex h-full min-w-0 flex-col bg-app-surface-sunken/55"
      onClick={(e) => e.stopPropagation()}
    >
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-app-border-subtle px-4">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-app-text-tertiary">
          {t('activity.details')}
        </span>
        <IconButton size="xs" label={t('common.close')} onClick={onClose} className="rounded-full">
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>
      </header>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
        {selectedCount > 1 ? (
          <div className="space-y-4">
            <div className="py-4">
              <FolderOpen className="h-8 w-8 text-app-text-secondary" aria-hidden="true" />
              <p className="mt-3 text-app-title font-semibold text-app-text">
                {t('workspace.selected_count', { count: selectedCount })}
              </p>
            </div>
            <div>
              <Button variant="ghost" className="h-9 w-full justify-start" onClick={onBulkDownload} leadingIcon={<Download className="h-4 w-4" />}>
                {t('files.download')}
              </Button>
              <Button variant="ghost" className="h-9 w-full justify-start" onClick={onBulkMove} leadingIcon={<ArrowRightLeft className="h-4 w-4" />}>
                {t('files.move_to')}
              </Button>
              <Button variant="ghost" className="h-9 w-full justify-start" onClick={onBulkShare} leadingIcon={<Link className="h-4 w-4" />}>
                {t('files.share')}
              </Button>
              <Button variant="ghost" className="h-9 w-full justify-start" onClick={onClearSelection}>
                {t('files.clear_selection')}
              </Button>
              <div className="my-1 h-px bg-app-border-subtle" />
              <Button variant="ghost" className="h-9 w-full justify-start text-app-danger hover:bg-app-danger/10 hover:text-app-danger" onClick={onBulkDelete} leadingIcon={<Trash2 className="h-4 w-4" />}>
                {t('files.delete')}
              </Button>
            </div>
          </div>
        ) : file && actions ? (
          <div className="space-y-5">
            <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl bg-app-surface shadow-xs ring-1 ring-inset ring-app-border-subtle">
              {thumbnail ? (
                <img
                  src={thumbnail}
                  alt={fileName}
                  className="h-full w-full object-contain"
                />
              ) : actions.isFolder ? (
                <Folder className="h-12 w-12 text-app-text-secondary" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <FileTypeIcon filename={file.name} size="lg" className="h-12 w-12" />
              )}
              {file.encryption_state && file.encryption_state !== 'plain' && (
                <div className="absolute end-2 top-2">
                  <EncryptionBadge state={file.encryption_state} />
                </div>
              )}
            </div>

            <h2 className="break-words text-base font-semibold leading-snug text-app-text"><bdi dir="auto">{fileName}</bdi></h2>
            <dl className="mac-pref-card divide-y divide-app-border-subtle text-xs">
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-app-text-secondary">
                  <HardDrive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('common.size')}
                </dt>
                <dd className="break-words text-end font-mono font-medium tabular-nums text-app-text">{file.is_multipart && file.encryption_state !== 'plain' && file.encryption_state !== 'encrypted_unlocked' ? 'TDMP1' : file.sizeStr || '—'}</dd>
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-app-text-secondary">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('common.date')}
                </dt>
                <dd className="text-end font-medium tabular-nums text-app-text" title={file.created_at}>{dateLabel}</dd>
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-app-text-secondary">
                  <Folder className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('common.folders')}
                </dt>
                <dd className="break-words text-end font-medium text-app-text" title={folderName}>
                  <bdi dir="auto">{folderName}</bdi>
                </dd>
              </div>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-3 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-app-text-secondary">
                  <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('workspace.protection')}
                </dt>
                <dd className="text-end font-medium text-app-text">
                  {file.encryption_state && file.encryption_state !== 'plain'
                    ? t('settings.protected')
                    : t('workspace.protection_plain')}
                </dd>
              </div>
            </dl>

            {file.is_multipart && file.part_count && (file.encryption_state === 'plain' || file.encryption_state === 'encrypted_unlocked') ? <p className="text-ui text-app-text-secondary">{t('files.multipart_count', { count: file.part_count })}</p> : null}
            <div className="border-t border-app-border-subtle pt-3">
              <Button variant="ghost" className="h-9 w-full justify-start" onClick={() => onPreview(file)} leadingIcon={actions.isFolder ? <FolderOpen className="h-4 w-4" /> : actions.previewAction === 'play' ? <Play className="h-4 w-4" /> : actions.previewAction === 'view_pdf' ? <FileText className="h-4 w-4" /> : <Eye className="h-4 w-4" />}>
                {actions.isFolder ? t('files.open') : actions.previewAction === 'play' ? t('common.play') : actions.previewAction === 'view_pdf' ? t('files.view_pdf') : t('files.preview')}
              </Button>
              <Button variant="ghost" className="h-9 w-full justify-start" onClick={() => onDownload(file)} leadingIcon={<Download className="h-4 w-4" />}>{t('files.download')}</Button>
              {actions.canShare && onShare && <Button variant="ghost" className="h-9 w-full justify-start" onClick={() => onShare(file)} leadingIcon={<Link className="h-4 w-4" />}>{t('files.share')}</Button>}
              {actions.canMove && onMove && <Button variant="ghost" className="h-9 w-full justify-start" onClick={() => onMove(file)} leadingIcon={<ArrowRightLeft className="h-4 w-4" />}>{t('files.move')}</Button>}
              {actions.canRename && onRename && <Button variant="ghost" className="h-9 w-full justify-start" onClick={() => onRename(file)} leadingIcon={<Pencil className="h-4 w-4" />}>{t('files.rename')}</Button>}
              {!actions.isFolder && onToggleFavorite && <Button variant="ghost" aria-pressed={Boolean(file.is_favorite)} className="h-9 w-full justify-start" onClick={() => onToggleFavorite(file)} leadingIcon={<Star className={`h-4 w-4 ${file.is_favorite ? 'fill-current' : ''}`} />}>{t(file.is_favorite ? 'navigation_copy.favorite_remove' : 'navigation_copy.favorite_add')}</Button>}
              {!actions.isFolder && onTogglePinned && <Button variant="ghost" aria-pressed={Boolean(file.is_pinned)} className="h-9 w-full justify-start" onClick={() => onTogglePinned(file)} leadingIcon={<Pin className={`h-4 w-4 ${file.is_pinned ? 'fill-current' : ''}`} />}>{t(file.is_pinned ? 'navigation_copy.unpin' : 'navigation_copy.pin')}</Button>}
              {!actions.isFolder && <Button variant="ghost" className="h-9 w-full justify-start" onClick={() => requestFileOrganization(file, fileFolderId)} leadingIcon={<FolderOpen className="h-4 w-4" />}>{t('workspace.organize_file')}</Button>}
              <div className="my-2 border-t border-app-border-subtle" />
              <Button variant="ghost" className="h-9 w-full justify-start text-app-danger hover:bg-app-danger/10 hover:text-app-danger" onClick={() => onDelete(file)} leadingIcon={<Trash2 className="h-4 w-4" />}>{t('files.delete')}</Button>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center text-app-text-secondary">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-ui font-medium text-app-text-secondary">{t('workspace.select_file')}</p>
            <p className="mt-1 text-metadata text-app-text-tertiary">{t('shortcut_labels.open')}</p>
          </div>
        )}
      </div>
    </aside>
  );
}
