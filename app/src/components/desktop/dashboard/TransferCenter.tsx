import { transferError } from '../../../services/transferError';
import { useEffect, useMemo, useState } from 'react';
import { RetryFailedUploadsButton } from '../../shared/RetryFailedUploadsButton';
import { TransferSortControl } from '../../shared/TransferSortControl';
import { sortTransfers, type TransferSortOrder } from '../../../services/transferSort';
import { CheckCircle2, ChevronDown, ChevronUp, Download, Pause, Play, UploadCloud, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DownloadItem, QueueItem, TelegramFolder } from '../../../types';
import { formatBytes } from '../../../utils';
import { Badge, Button, IconButton, Progress } from '../../ui';
import { stopControlShortcuts } from './useTopBarController';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../ui/Tabs';

interface TransferCenterProps {
  openRequest?: number;
  presentation?: 'floating' | 'page';
  onClose?: () => void;
  uploads: QueueItem[];
  downloads: DownloadItem[];
  folders?: TelegramFolder[];
  onClearUploads: () => void;
  onCancelUploads: () => void;
  onPauseUploads: () => void;
  onResumeUploads: () => void;
  onCancelUpload: (id: string) => void;
  onRetryUpload: (id: string) => void;
  onRetryFailedUploads: () => void;
  retryingFailedUploads: boolean;
  onClearDownloads: () => void;
  onCancelDownloads: () => void;
  onPauseDownloads: () => void;
  onResumeDownloads: () => void;
  onCancelDownload: (id: string) => void;
  onRetryDownload: (id: string) => void;
}

type TransferStatus = QueueItem['status'] | DownloadItem['status'];

function canCancelTransfer(item: QueueItem | DownloadItem) {
  return !['success', 'error', 'cancelled'].includes(item.status);
}

function QueuePlaybackAction({ paused = false, direction, onClick }: {
  paused?: boolean;
  direction: 'upload' | 'download';
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const action = t(paused ? 'activity.resume' : 'activity.pause');
  const title = t(direction === 'upload' ? 'activity.uploads' : 'activity.downloads');
  const Icon = paused ? Play : Pause;
  return <button type="button" onClick={onClick} aria-label={`${action} ${title}`} className="quiet-control flex min-h-9 shrink-0 items-center gap-1.5 px-2 text-badge font-medium text-app-text-secondary"><Icon className="h-3.5 w-3.5" aria-hidden="true" />{action}</button>;
}

function statusKey(status: TransferStatus) {
  const normalized = status === 'success' ? 'completed' : status === 'error' ? 'failed' : status;
  return `activity.status_${normalized}`;
}

function statusTone(status: TransferStatus): 'neutral' | 'accent' | 'success' | 'warning' | 'danger' {
  if (status === 'success') return 'success';
  if (status === 'error') return 'danger';
  if (['waiting_for_network', 'waiting_for_unlock', 'cooldown'].includes(status)) return 'warning';
  if (['uploading', 'downloading', 'encrypting', 'decrypting', 'verifying'].includes(status)) return 'accent';
  return 'neutral';
}

function fileName(item: QueueItem | DownloadItem) {
  return 'filename' in item ? item.filename : (item.url || item.path).split(/[\\/]/).pop() || item.path;
}

function isTransferStage(status: TransferStatus) {
  return ['uploading', 'downloading', 'encrypting', 'decrypting', 'verifying'].includes(status);
}

function isSkipped(item: QueueItem | DownloadItem) {
  return 'filename' in item && item.downloadOutcome === 'skipped';
}

function TransferProgress({ item, label }: { item: QueueItem | DownloadItem; label: string }) {
  const { t } = useTranslation();
  if (!isTransferStage(item.status)) return null;

  const bytes = 'filename' in item ? item.downloadedBytes : item.uploadedBytes;
  const totalBytes = item.totalBytes;
  const canMeasureBytes = typeof bytes === 'number' && Number.isFinite(bytes)
    && typeof totalBytes === 'number' && Number.isFinite(totalBytes) && totalBytes > 0;
  const canMeasurePercent = item.status !== 'verifying'
    && typeof item.progress === 'number' && Number.isFinite(item.progress);
  const knownProgress = item.status !== 'verifying' && (canMeasureBytes || canMeasurePercent);

  if (!knownProgress) {
    return (
      <div className="mt-2 flex items-center gap-2" data-testid={`transfer-progress-${item.id}`}>
        <span className="h-2 w-2 shrink-0 rounded-full bg-app-accent animate-pulse motion-reduce:animate-none" aria-hidden="true" />
        <span className="text-metadata text-app-text-secondary" role="status">{t('activity.progress_unknown')}</span>
      </div>
    );
  }

  const measured = canMeasureBytes
    ? (bytes / totalBytes) * 100
    : item.progress as number;
  const progress = Math.min(100, Math.max(0, measured));
  const bytesLabel = canMeasureBytes ? `${formatBytes(bytes)} / ${formatBytes(totalBytes)}` : null;
  return (
    <div className="mt-2 space-y-1" data-testid={`transfer-progress-${item.id}`}>
      <div className="flex items-center justify-between gap-3 text-metadata text-app-text-secondary">
        {bytesLabel && <span className="tabular-nums">{bytesLabel}</span>}
        <span className="ms-auto tabular-nums">{t('activity.progress', { progress: Math.round(progress) })}</span>
      </div>
      <Progress value={progress} label={label} className="h-1.5" />
    </div>
  );
}

function TransferRow({
  item,
  direction,
  folders,
  onCancel,
  onRetry,
  retryBusy = false,
}: {
  item: QueueItem | DownloadItem;
  direction: 'upload' | 'download';
  folders: TelegramFolder[];
  onCancel: () => void;
  onRetry: () => void;
  retryBusy?: boolean;
}) {
  const { t } = useTranslation();
  const name = fileName(item);
  const retryable = ['error', 'cancelled', 'waiting_for_unlock'].includes(item.status);
  const retryLabel = t(item.status === 'waiting_for_unlock' ? 'protection_labels.provide_credentials' : 'activity.retry');
  const cancellable = canCancelTransfer(item);
  const destination = item.folderId === null
    ? t('common.saved_messages')
    : folders.find(folder => folder.id === item.folderId)?.name;
  const protection = 'filename' in item ? item.protectionMode : item.protection?.mode;
  const protectionLabel = t(`settings.encryption_mode_${['vault', 'passphrase', 'vault_and_passphrase'].includes(protection || '') ? protection : 'standard'}`);
  const active = isTransferStage(item.status);
  const speed = active && item.speedBytesPerSec && item.speedBytesPerSec > 0
    ? formatBytes(item.speedBytesPerSec)
    : null;

  return (
    <article data-testid={`transfer-row-${item.id}`} className="space-y-2 border-t border-app-border px-4 py-3 first:border-t-0 sm:px-6">
      <div className="flex min-w-0 flex-wrap items-start gap-3 sm:flex-nowrap">
        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center text-app-text-secondary" aria-hidden="true">
          {direction === 'upload' ? <UploadCloud className="h-4 w-4" /> : <Download className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-[1_1_160px]">
          <p className="truncate text-sm font-medium text-app-text" title={name}>{name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge tone={isSkipped(item) ? 'neutral' : statusTone(item.status)}>{t(isSkipped(item) ? 'downloadCollision.skipped' : statusKey(item.status))}</Badge>
            {speed && <span className="text-metadata tabular-nums text-app-text-secondary">{speed}/s</span>}
          </div>
          {(item.error || item.errorCategory) && <p className="mt-1 break-words text-metadata text-app-danger" role={item.status === 'error' ? 'alert' : 'status'}>{transferError(item, t)}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {retryable && <Button size="sm" variant="primary" disabled={retryBusy} aria-label={`${retryLabel}: ${name}`} onClick={onRetry}>{retryLabel}</Button>}
          {cancellable && <IconButton size="sm" label={`${t('activity.cancel')} ${name}`} tone="danger" onClick={onCancel}><X className="h-4 w-4" aria-hidden="true" /></IconButton>}
        </div>
      </div>
      <TransferProgress item={item} label={name} />
      {direction === 'upload' && (destination || protection) && (
        <details className="group ps-11">
          <summary className="flex min-h-7 cursor-pointer list-none items-center gap-1.5 text-badge font-medium text-app-text-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-app-accent">
            <ChevronDown className="h-3.5 w-3.5 group-open:rotate-180" aria-hidden="true" />
            {t('activity.details')}
          </summary>
          <dl className="mt-2 grid gap-2 border-t border-app-border-subtle pt-2 text-metadata sm:grid-cols-2">
            {destination && <div className="min-w-0"><dt className="text-app-text-tertiary">{t('files.destination_folder')}</dt><dd className="truncate text-app-text" title={destination}>{destination}</dd></div>}
            {protection && <div className="min-w-0"><dt className="text-app-text-tertiary">{t('settings.tab_encryption')}</dt><dd className="truncate text-app-text">{protectionLabel}</dd></div>}
          </dl>
        </details>
      )}
    </article>
  );
}

function TransferQueueSection({
  direction,
  items,
  paused,
  folders,
  onPause,
  onResume,
  onCancelAll,
  onClear,
  onCancel,
  onRetry,
  onRetryFailed,
  retryBusy = false,
  showHeading = true,
}: {
  direction: 'upload' | 'download';
  items: Array<QueueItem | DownloadItem>;
  paused: number;
  folders: TelegramFolder[];
  onPause: () => void;
  onResume: () => void;
  onCancelAll: () => void;
  onClear: () => void;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onRetryFailed?: () => void;
  retryBusy?: boolean;
  showHeading?: boolean;
}) {
  const { t } = useTranslation();
  const title = t(direction === 'upload' ? 'activity.uploads' : 'activity.downloads');
  const canCancel = items.some(canCancelTransfer);
  const canPause = items.some(item => canCancelTransfer(item) && item.status !== 'paused');
  const canClear = items.some(item => ['success', 'error', 'cancelled'].includes(item.status));
  return (
    <section aria-label={title}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border px-4 py-3 sm:px-6">
        {showHeading && <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-app-text">{title}</h3>
          <Badge>{items.length}</Badge>
        </div>}
        <div className="ms-auto flex flex-wrap items-center gap-3 text-badge">
          {onRetryFailed && <RetryFailedUploadsButton count={items.reduce((count, item) => count + Number(item.status === 'error'), 0)} busy={retryBusy} onRetry={onRetryFailed} />}
          {canPause && <QueuePlaybackAction direction={direction} onClick={onPause} />}
          {paused > 0 && <QueuePlaybackAction direction={direction} onClick={onResume} paused />}
          {canCancel && <button type="button" onClick={onCancelAll} className="quiet-control min-h-8 px-2 text-app-danger" aria-label={`${t('activity.cancel')} ${title}`}>{t('common.cancel')}</button>}
          <button type="button" onClick={onClear} disabled={!canClear} className="quiet-control min-h-8 px-2 text-app-accent disabled:opacity-45">{t('settings.clear')}</button>
        </div>
      </header>
      {items.length === 0
        ? <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-6 py-12 text-center"><span className="text-app-text-tertiary" aria-hidden="true">{direction === 'upload' ? <UploadCloud className="h-8 w-8" /> : <Download className="h-8 w-8" />}</span><p className="text-sm text-app-text-secondary">{t('activity.empty')}</p></div>
        : items.map(item => <TransferRow key={item.id} item={item} direction={direction} folders={folders} onCancel={() => onCancel(item.id)} onRetry={() => onRetry(item.id)} retryBusy={retryBusy} />)}
    </section>
  );
}

export function TransferCenter({
  openRequest = 0,
  presentation = 'floating',
  onClose,
  uploads,
  downloads,
  folders = [],
  onClearUploads,
  onCancelUploads,
  onPauseUploads,
  onResumeUploads,
  onCancelUpload,
  onRetryUpload,
  onRetryFailedUploads,
  retryingFailedUploads,
  onClearDownloads,
  onCancelDownloads,
  onPauseDownloads,
  onResumeDownloads,
  onCancelDownload,
  onRetryDownload,
}: TransferCenterProps) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(true);
  const [direction, setDirection] = useState(uploads.length === 0 && downloads.length > 0 ? 'download' : 'upload');
  const [sortOrder, setSortOrder] = useState<TransferSortOrder>('oldest');
  const sortedUploads = useMemo(() => sortTransfers(uploads, sortOrder), [uploads, sortOrder]);
  const sortedDownloads = useMemo(() => sortTransfers(downloads, sortOrder), [downloads, sortOrder]);
  useEffect(() => {
    if (openRequest > 0) setExpanded(true);
  }, [openRequest]);
  if (presentation === 'floating' && uploads.length === 0 && downloads.length === 0) return null;

  let activeCount = 0;
  let pausedUploads = 0;
  let pausedDownloads = 0;
  let attentionCount = 0;
  let waitingCount = 0;
  let cooldownCount = 0;
  let completedCount = 0;
  let skippedCount = 0;
  let cancelledCount = 0;
  let aggregateSpeed = 0;
  const countItem = (item: QueueItem | DownloadItem) => {
    const active = isTransferStage(item.status);
    if (item.status === 'pending' || active) activeCount++;
    if (active) aggregateSpeed += item.speedBytesPerSec || 0;
    if (item.status === 'error' || item.status === 'waiting_for_unlock') attentionCount++;
    if (item.status === 'waiting_for_network') waitingCount++;
    if (item.status === 'cancelled') cancelledCount++;
    if (isSkipped(item)) skippedCount++;
    else if (item.status === 'success') completedCount++;
  };
  for (const item of uploads) {
    countItem(item);
    if (item.status === 'paused') pausedUploads++;
  }
  for (const item of downloads) {
    countItem(item);
    if (item.status === 'paused') pausedDownloads++;
    if (item.status === 'cooldown') cooldownCount++;
  }
  const pausedCount = pausedUploads + pausedDownloads;
  const totalCount = uploads.length + downloads.length;
  const allComplete = totalCount > 0 && completedCount === totalCount;
  const counts = [
    [t('activity.in_progress'), activeCount],
    [t('activity.attention'), attentionCount],
    [t('activity.status_paused'), pausedCount],
    [t('activity.status_waiting_for_network'), waitingCount],
    [t('activity.status_cooldown'), cooldownCount],
    [t('activity.status_completed'), completedCount],
    [t('downloadCollision.skipped'), skippedCount],
    [t('activity.status_cancelled'), cancelledCount],
  ] as const;
  const summary = counts.filter(([, count]) => count > 0).map(([label, count]) => `${label}: ${count}`).join(' · ')
    + (aggregateSpeed > 0 ? ` · ${formatBytes(aggregateSpeed)}/s` : '');

  const uploadSection = <TransferQueueSection showHeading={presentation !== 'page'} direction="upload" items={sortedUploads} paused={pausedUploads} folders={folders} onPause={onPauseUploads} onResume={onResumeUploads} onCancelAll={onCancelUploads} onClear={onClearUploads} onCancel={onCancelUpload} onRetry={onRetryUpload} onRetryFailed={onRetryFailedUploads} retryBusy={retryingFailedUploads} />;
  const downloadSection = <TransferQueueSection showHeading={presentation !== 'page'} direction="download" items={sortedDownloads} paused={pausedDownloads} folders={folders} onPause={onPauseDownloads} onResume={onResumeDownloads} onCancelAll={onCancelDownloads} onClear={onClearDownloads} onCancel={onCancelDownload} onRetry={onRetryDownload} />;

  if (presentation === 'page') return <section data-testid="transfer-center" data-presentation="page" aria-labelledby="transfer-page-title" onKeyDown={stopControlShortcuts} className="flex h-full min-h-0 w-full flex-col bg-transparent text-app-text">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-app-border-subtle px-5 py-4 sm:px-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 id="transfer-page-title" className="text-[19px] font-semibold tracking-[-0.024em]">{t('common.transfers')}</h1>
          {aggregateSpeed > 0 && <span className="rounded-full bg-app-accent-soft px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-app-accent">{formatBytes(aggregateSpeed)}/s</span>}
        </div>
        <p className="mt-0.5 text-xs tabular-nums text-app-text-secondary">{summary || t('activity.empty')}</p>
      </div>
      <TransferSortControl value={sortOrder} onChange={setSortOrder} />
    </header>
    <Tabs value={direction} onValueChange={setDirection} dir={i18n.dir()} className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-app-border-subtle px-5 py-2.5 sm:px-6">
        <TabsList aria-label={t('common.transfers')} className="mac-mini-segment h-auto max-w-full justify-start gap-1">
          <TabsTrigger value="upload" className="min-h-8 gap-2 rounded-lg px-3.5 text-xs font-medium data-[state=active]:bg-app-surface data-[state=active]:text-app-text data-[state=active]:shadow-xs"><UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />{t('activity.uploads')}<span className="rounded-full bg-app-hover px-1.5 py-0.5 text-[10px] tabular-nums">{uploads.length}</span></TabsTrigger>
          <TabsTrigger value="download" className="min-h-8 gap-2 rounded-lg px-3.5 text-xs font-medium data-[state=active]:bg-app-surface data-[state=active]:text-app-text data-[state=active]:shadow-xs"><Download className="h-3.5 w-3.5" aria-hidden="true" />{t('activity.downloads')}<span className="rounded-full bg-app-hover px-1.5 py-0.5 text-[10px] tabular-nums">{downloads.length}</span></TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="upload" className="custom-scrollbar mt-0 min-h-0 flex-1 overflow-y-auto">{uploadSection}</TabsContent>
      <TabsContent value="download" className="custom-scrollbar mt-0 min-h-0 flex-1 overflow-y-auto">{downloadSection}</TabsContent>
    </Tabs>
  </section>;

  return (
    <aside data-testid="transfer-center" data-ui-motion onKeyDown={stopControlShortcuts} className={`quiet-raised ui-enter fixed bottom-4 end-4 z-50 flex max-h-[min(560px,calc(100dvh-10rem))] flex-col overflow-hidden shadow-[var(--shadow-floating)] ${expanded ? 'w-[min(560px,calc(100vw-2rem))]' : 'w-[min(340px,calc(100vw-2rem))]'}`} aria-label={t('activity.title')}>
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-app-border-subtle bg-app-sidebar px-4 py-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-app-border bg-app-surface text-app-accent" aria-hidden="true"><UploadCloud className="h-4 w-4" /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-app-title font-semibold tracking-[-0.01em] text-app-text">{t('common.transfers')}</h2>
          <p className="truncate text-metadata tabular-nums text-app-text-secondary" title={summary}>{summary}</p>
        </div>
        {onClose && <IconButton size="sm" label={t('common.close')} onClick={onClose}><X className="h-4 w-4" /></IconButton>}
        <IconButton
          size="sm"
          label={`${expanded ? t('common.close') : t('files.open')} ${t('common.transfers')}`}
          aria-expanded={expanded}
          aria-controls={expanded ? 'desktop-transfer-details' : undefined}
          onClick={() => setExpanded(value => !value)}
        >
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </IconButton>
      </header>

      {expanded && (
        <div className="flex shrink-0 justify-end border-b border-app-border-subtle px-4 py-2">
          <TransferSortControl value={sortOrder} onChange={setSortOrder} />
        </div>
      )}

      {expanded && (
        <div id="desktop-transfer-details" data-ui-motion className="ui-enter min-h-0 flex-1 overflow-y-auto">
          {uploads.length > 0 && uploadSection}
          {downloads.length > 0 && downloadSection}
          {allComplete && (
            <div className="flex items-center gap-3 border-t border-app-border-subtle px-4 py-3 text-sm" role="status">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-app-success" aria-hidden="true" />
              <span className="font-medium text-app-text">{t('activity.status_completed')}</span>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
