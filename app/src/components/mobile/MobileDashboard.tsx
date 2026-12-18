import { lazy, Suspense, useState, useCallback, useMemo, useEffect, useLayoutEffect, useRef, useContext } from 'react';
import { AccountScope } from '../../context/AccountScope';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '../ui/Sheet';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '../ui/DropdownMenu';
import type { SettingsTab } from '../desktop/dashboard/SettingsModal';
import { Folder, Download, LogOut, RefreshCw, UploadCloud, MoreVertical, Trash2, Pencil, Globe, Lock, ChevronDown, ChevronRight, Search, Share2, Link, Copy, Check, X, Loader2, Eye, EyeOff, Pause, Play, RotateCcw, CheckCircle2 } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { listen } from '@tauri-apps/api/event';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BottomNavBar } from './BottomNavBar';
import { Progress } from '../ui/Feedback';
import { TouchFileList } from './TouchFileList';
import { ThemeToggle } from '../shared/ThemeToggle';
import AdsterraBanner from '../shared/AdsterraBanner';
import { DriveConceptTour } from '../desktop/dashboard/DriveConceptTour';
import { ActionPopover, ActionItem } from './ActionPopover';
import { ShareDialog } from '../desktop/dashboard/ShareDialog';
import { RenameFolderSheet } from './RenameFolderSheet';
import { SupporterOfferDialog } from '../shared/SupporterOfferDialog';
import { usePlatform } from '../../hooks/usePlatform';
import { useTelegramConnection } from '../../hooks/useTelegramConnection';
import { useFileUpload } from '../../hooks/useFileUpload';
import { useFileDownload } from '../../hooks/useFileDownload';
import { useFileOperations } from '../../hooks/useFileOperations';
import { useFileSharing } from '../../hooks/useFileSharing';
import { useActionScope } from '../../hooks/useActionScope';
import { applyProxySettings } from '../../services/networkSettings';
import { fileQueryKey, refreshFolderFiles } from '../../services/fileListRefresh';
import { renameKind } from '../../services/fileIdentity';
import { formatBytes, isMediaFile, isPdfFile, isImageFile, copyToClipboard } from '../../utils';
import { LazyFeatureBoundary } from '../shared/LazyFeatureBoundary';
import { TelegramFile, TelegramFolder, BandwidthStats } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { useSupporter } from '../../context/SupporterContext';
import { useTranslation } from 'react-i18next';
import { useConfirm } from '../../context/ConfirmContext';
import { BandwidthWidget } from '../desktop/dashboard/BandwidthWidget';
import type { OfflineCacheStatus } from '../../types';
import { evaluateAndroidTransferPolicy, type AndroidTransferEnvironment } from '../../services/androidTransferPolicy';
import {
  shouldShowSupporterPrompt,
  SUPPORTER_VALUE_MOMENT_EVENT,
  type SupporterPromptTrigger,
} from '../../services/supporterVisibility';
import i18n from '../../i18n';

const LazyHelpCenterDialog = lazy(() => import('../desktop/dashboard/HelpCenterDialog').then((module) => ({ default: module.HelpCenterDialog })));
const LazySettingsPage = lazy(() => import('../desktop/dashboard/SettingsModal').then(module => ({ default: module.SettingsModal })));
const LazyRenameFileModal = lazy(() => import('../desktop/dashboard/RenameFileModal').then(module => ({ default: module.RenameFileModal })));
const LazyCreateFolderDialog = lazy(() => import('../desktop/dashboard/CreateFolderDialog').then(module => ({ default: module.CreateFolderDialog })));
const LazyAccountTrigger = lazy(() => import('../desktop/dashboard/AccountTrigger').then(module => ({ default: module.AccountTrigger })));
type MobileSettingsCategory = SettingsTab | 'diagnostics' | 'android-transfers' | 'android-media' | 'android-privacy' | 'offline' | 'shared-files';
const sharedSettingsCategories: SettingsTab[] = ['general', 'themes', 'privacy', 'encryption', 'sharing', 'sync', 'webdav', 'proxy', 'vpn', 'advanced', 'license', 'about'];
const LazyMobileMediaPlayer = lazy(() => import('./MobileMediaPlayer').then((module) => ({ default: module.MobileMediaPlayer })));
const LazyPdfViewer = lazy(() => import('../desktop/dashboard/PdfViewer').then((module) => ({ default: module.PdfViewer })));
const LazyPreviewModal = lazy(() => import('../desktop/dashboard/PreviewModal').then((module) => ({ default: module.PreviewModal })));

interface AndroidPlaybackHistoryEntry {
  mediaId: string;
  title: string;
  positionMs: number;
  durationMs: number;
  completed: boolean;
  lastPlayedAt: number;
}

function MobileSettingToggle({ checked, label, description, onChange }: {
  checked: boolean;
  label: string;
  description: string;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-app-border py-4 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-app-text">{label}</p>
        <p className="mt-1 text-xs leading-5 text-app-text-secondary">{description}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center">
        <span className={`relative h-6 w-11 rounded-full ${checked ? 'bg-app-accent' : 'bg-app-border-strong'}`}><span className={`absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-app-surface ${checked ? 'translate-x-5 rtl:-translate-x-5' : ''}`} /></span>
      </button>
    </div>
  );
}

function MobileTransferProgress({ item, name }: { item: { status: string; progress?: number }; name: string }) {
  const { t } = useTranslation();
  if (!['uploading', 'downloading', 'encrypting', 'decrypting', 'verifying'].includes(item.status)) return null;
  if (item.status === 'verifying' || typeof item.progress !== 'number' || !Number.isFinite(item.progress)) {
    return <p role="status" className="mt-2 text-xs text-app-text-secondary">{t('activity.progress_unknown')}</p>;
  }
  return <Progress value={Math.min(100, Math.max(0, item.progress))} label={name} className="mt-2 h-1" />;
}

export default function MobileDashboard({ onLogout }: { onLogout: () => void }) {
  const scrollRootRef = useRef<HTMLElement>(null);
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'files' | 'downloads' | 'settings'>('files');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [settingsCategory, setSettingsCategory] = useState<MobileSettingsCategory | null>(null);
  const [folderActionMenu, setFolderActionMenu] = useState<TelegramFolder | null>(null);
  const [renameFolder, setRenameFolder] = useState<{ id: number; name: string } | null>(null);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const profiles = useContext(AccountScope);
  const { isAndroid, isTelevision } = usePlatform();
  const { settings, updateSetting, isLoaded: settingsLoaded } = useSettings();
  const { status: supporterStatus } = useSupporter();
  const [showHelp, setShowHelp] = useState(false);
  const [supporterOfferTrigger, setSupporterOfferTrigger] = useState<SupporterPromptTrigger | null>(null);

  // ── Android deep-link listener (https://t.me/ links) ──────────────────
  useEffect(() => {
    if (!isAndroid) return;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        unlisten = await onOpenUrl((urls) => {
          if (urls.length > 0) {
            const url = urls[0];
            toast.success(`Telegram link received: ${url}`, { duration: 5000 });
          }
        });
      } catch (e) {
        console.warn('[DeepLink] Failed to register listener:', e);
      }
    })();
    return () => { unlisten?.(); };
  }, [isAndroid]);

  // ── Android share-received listener (warm start) ──────────────────────
  useEffect(() => {
    if (!isAndroid) return;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        unlisten = await listen<{ count: number }>('share-received', (event) => {
          const count = event.payload?.count ?? 0;
          if (count > 0) {
            void queryClient.invalidateQueries({ queryKey: ['cached-files'] });
            const label = count === 1 ? '1 file' : `${count} files`;
            toast.success(`${label} received! Ready to upload.`, { duration: 4000 });
          }
        });
      } catch (e) {
        console.warn('[Share] Failed to register listener:', e);
      }
    })();
    return () => { unlisten?.(); };
  }, [isAndroid, queryClient]);

  // ── Android cold-start share check ────────────────────────────────────
  useEffect(() => {
    if (!isAndroid) return;
    (async () => {
      try {
        const count = await invoke<number>('cmd_get_pending_share_count');
        if (count > 0) {
          void queryClient.invalidateQueries({ queryKey: ['cached-files'] });
          const label = count === 1 ? '1 file' : `${count} files`;
          toast.success(`${label} received! Ready to upload.`, { duration: 4000 });
        }
      } catch (e) {
        // Best-effort; JNI cache may not be ready on very early mount
        console.warn('[Share] Cold-start check failed (may be expected):', e);
      }
    })();
  }, [isAndroid, queryClient]);

  // Sync proxy settings to backend whenever they change
  useEffect(() => {
    if (!settingsLoaded) return;
    void applyProxySettings(settings).catch(() => undefined);
  }, [
    settings.proxyEnabled, settings.proxyType, settings.proxyHost,
    settings.proxyPort, settings.proxyUsername, settings.proxyPassword, settingsLoaded,
  ]);

  const {
    store, folders, activeFolderId, setActiveFolderId, isSyncing, isConnected,
    handleLogout, handleSyncFolders, handleCreateFolder, handleFolderDelete,
    handleFolderRename, handleFolderToggleVisibility, handleExportFolderInvite, accountId
  } = useTelegramConnection(onLogout);
  const ownerId = accountId;
  const captureAction = useActionScope(ownerId);

  const { data: androidTransferEnvironment } = useQuery({
    queryKey: ['android-transfer-environment'],
    queryFn: () => invoke<AndroidTransferEnvironment>('cmd_get_android_transfer_environment'),
    enabled: isAndroid,
    refetchInterval: isAndroid ? 60_000 : false,
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    if (!isAndroid) return;
    const handleEnvironmentChange = (event: Event) => {
      const environment = (event as CustomEvent<AndroidTransferEnvironment>).detail;
      if (environment && typeof environment.connected === 'boolean') {
        queryClient.setQueryData(['android-transfer-environment'], environment);
      } else {
        void queryClient.invalidateQueries({ queryKey: ['android-transfer-environment'] });
      }
    };
    window.addEventListener('android-environment-change', handleEnvironmentChange);
    return () => window.removeEventListener('android-environment-change', handleEnvironmentChange);
  }, [isAndroid, queryClient]);
  const androidTransferGate = useMemo(
    () => evaluateAndroidTransferPolicy(androidTransferEnvironment, settings),
    [androidTransferEnvironment, settings],
  );
  const transferAllowed = !isAndroid || (isConnected && androidTransferGate.allowed);
  const transferWaitingReason = !isConnected
    ? 'Waiting for the Telegram connection'
    : androidTransferGate.reason ?? 'Waiting for Android transfer conditions';

  useEffect(() => {
    if (!isAndroid || !settingsLoaded) return;
    void invoke('cmd_configure_android_transfer_recovery', {
      wifiOnly: settings.androidWifiOnlyTransfers,
      allowRoaming: settings.androidAllowRoaming,
      requireCharging: settings.androidRequireCharging,
      pauseOnLowBattery: settings.androidPauseOnLowBattery,
    }).catch(error => console.warn('[Transfer] Unable to configure Android recovery:', error));
  }, [
    isAndroid,
    settings.androidAllowRoaming,
    settings.androidPauseOnLowBattery,
    settings.androidRequireCharging,
    settings.androidWifiOnlyTransfers,
    settingsLoaded,
  ]);

  const {
    uploadQueue, handleDropUpload, handleManualUpload, clearFinished: clearUploads,
    cancelAll: cancelUploads, pauseAll: pauseUploads, resumeAll: resumeUploads,
    cancelItem: cancelUpload, retryItem: retryUpload,
  } = useFileUpload(activeFolderId, store, transferAllowed, transferWaitingReason, ownerId ?? undefined);
  const {
    downloadQueue, queueDownload, queueBulkDownload, clearFinished: clearDownloads,
    cancelAll: cancelDownloads, pauseAll: pauseDownloads, resumeAll: resumeDownloads,
    cancelItem: cancelDownload, retryItem: retryDownload,
  } = useFileDownload(store, transferAllowed, transferWaitingReason, ownerId ?? undefined);

  const [playingFile, setPlayingFile] = useState<TelegramFile | null>(null);
  const closePlayer = useCallback(() => setPlayingFile(null), []);
  const mediaPreferences = useMemo(() => ({
    privateMetadata: settings.androidPrivateMediaMetadata,
    privacyScreen: settings.androidPrivacyScreen,
    orientation: settings.androidMediaOrientation,
    subtitleScale: settings.androidSubtitleScale,
    playbackSpeed: settings.androidPlaybackSpeed,
  }), [settings.androidPrivateMediaMetadata, settings.androidPrivacyScreen, settings.androidMediaOrientation, settings.androidSubtitleScale, settings.androidPlaybackSpeed]);
  const [pdfFile, setPdfFile] = useState<TelegramFile | null>(null);
  const [previewFile, setPreviewFile] = useState<TelegramFile | null>(null);
  const { shareFile, shareOwnerId, setShareFile, bulkShareLinks, bulkShareLoading, bulkShareCopied, setBulkShareLinks,
    createBulkShares, handleCopyBulkLink, handleNativeShareBulkLink } = useFileSharing(ownerId, activeFolderId);
  const [uploadingCacheFiles, setUploadingCacheFiles] = useState<Set<string>>(new Set());
  const transferServiceRunningRef = useRef(false);
  const transferNotificationTimerRef = useRef<number | null>(null);
  const transferNotificationStateRef = useRef({ active: 0, progress: 0, speed: 0, paused: false });

  // ── Connection diagnostics state ──────────────────────────────────────
  const [checkingLatency, setCheckingLatency] = useState(false);
  const [copyingDiagnostics, setCopyingDiagnostics] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const { data: bandwidth } = useQuery({
    queryKey: ['bandwidth'],
    queryFn: () => invoke<BandwidthStats>('cmd_get_bandwidth'),
    refetchInterval: activeTab === 'settings' ? 5000 : false,
  });

  const {
    data: offlineCache,
    isFetching: offlineCacheLoading,
    refetch: refetchOfflineCache,
  } = useQuery({
    queryKey: ['offline-cache-status'],
    queryFn: () => invoke<OfflineCacheStatus>('cmd_get_offline_cache_status'),
    enabled: activeTab === 'settings',
  });

  const clearOfflineCache = useCallback(async () => {
    const accepted = await confirm({
      title: t('settings.clear_offline_cache_title'),
      message: t('settings.clear_offline_cache_desc'),
      confirmText: t('settings.clear'),
      variant: 'danger',
    });
    if (!accepted) return;
    try {
      await invoke('cmd_clean_preview_cache');
      await refetchOfflineCache();
      toast.success(t('settings.offline_cache_cleared'));
    } catch {
      toast.error(t('settings.cache_clear_failed'));
    }
  }, [confirm, refetchOfflineCache, t]);

  useEffect(() => {
    if (!isAndroid || !settingsLoaded) return;
    void invoke('cmd_set_preview_cache_limit', { maxGb: settings.androidMediaCacheMaxGb })
      .then(() => refetchOfflineCache())
      .catch(error => console.warn('[Media] Unable to configure offline cache:', error));
  }, [isAndroid, refetchOfflineCache, settings.androidMediaCacheMaxGb, settingsLoaded]);

  const handleCheckLatency = useCallback(async () => {
    setCheckingLatency(true);
    setLatencyMs(null);
    try {
      const ms = await invoke<number>('cmd_check_latency');
      setLatencyMs(ms);
      if (ms >= 0) {
        const emoji = ms < 100 ? '🟢' : ms < 250 ? '🟡' : '🔴';
        toast.success(`${emoji} Ping: ${ms}ms to Telegram DC`);
      } else {
        toast.error('Unable to reach Telegram servers');
      }
    } catch (e) {
      console.warn('Ping check failed:', e);
      toast.error('Unable to reach Telegram servers');
      setLatencyMs(-1);
    } finally {
      setCheckingLatency(false);
    }
  }, []);

  const handleCopyDiagnostics = useCallback(async () => {
    setCopyingDiagnostics(true);
    try {
      const diagnostics = await invoke<string>('cmd_get_system_diagnostics');
      await copyToClipboard(diagnostics);
      toast.success(t('settings.diagnostics_copied'));
    } catch (error) {
      toast.error(t('settings.failed_prefix', { error: String(error) }));
    } finally {
      setCopyingDiagnostics(false);
    }
  }, [t]);

  const handleBiometricLockToggle = useCallback(async () => {
    if (settings.androidBiometricLock) {
      updateSetting('androidBiometricLock', false);
      return;
    }
    try {
      const available = await invoke<boolean>('cmd_get_android_authentication_available');
      if (!available) {
        toast.error('Set a device PIN, pattern, password, or supported biometric before enabling app lock.');
        return;
      }
      const authenticated = await invoke<boolean>('cmd_android_authenticate', { reason: 'Authenticate to enable Telegram Drive app lock' });
      if (authenticated) updateSetting('androidBiometricLock', true);
    } catch (error) {
      toast.error(`Could not enable Android app lock: ${error}`);
    }
  }, [settings.androidBiometricLock, updateSetting]);

  useEffect(() => {
    if (!isAndroid || !settingsLoaded) return;
    void invoke<boolean>('cmd_configure_android_privacy', {
      biometricLock: settings.androidBiometricLock,
      privacyScreen: settings.androidPrivacyScreen,
      timeoutMinutes: settings.androidLockAfterBackgroundMinutes,
    }).then(available => {
      if (!available && settings.androidBiometricLock) updateSetting('androidBiometricLock', false);
    }).catch(error => console.warn('[Privacy] Unable to configure Android privacy:', error));
  }, [
    isAndroid,
    settings.androidBiometricLock,
    settings.androidLockAfterBackgroundMinutes,
    settings.androidPrivacyScreen,
    settingsLoaded,
    updateSetting,
  ]);

  // The in-app sponsor placement is TV-safe and remains available to free users.
  // Keep it suppressed during media, previews, dialogs, and active transfers so it
  // never covers playback controls or interrupts a bandwidth-sensitive operation.
  const adVisible = !playingFile && !pdfFile && !previewFile && !shareFile && !bulkShareLinks
    && !showHelp && !supporterOfferTrigger && !settingsCategory && !isSidebarOpen && !folderActionMenu && !renameFolder && settings.driveTourSeen
    && !uploadQueue.some(item => ['pending', 'uploading', 'downloading', 'encrypting', 'verifying'].includes(item.status))
    && !downloadQueue.some(item => ['pending', 'cooldown', 'downloading', 'decrypting', 'verifying'].includes(item.status));

  const activeUploadCount = uploadQueue.filter(item => ['pending', 'uploading', 'downloading', 'encrypting', 'verifying'].includes(item.status)).length;
  const activeDownloadCount = downloadQueue.filter(item => ['pending', 'cooldown', 'downloading', 'decrypting', 'verifying'].includes(item.status)).length;
  const pausedUploadCount = uploadQueue.filter(item => item.status === 'paused').length;
  const pausedDownloadCount = downloadQueue.filter(item => item.status === 'paused').length;
  const networkWaitingCount = [...uploadQueue, ...downloadQueue].filter(item => item.status === 'waiting_for_network').length;
  const aggregateTransferSpeed = [...uploadQueue, ...downloadQueue].reduce((sum, item) => sum + (item.speedBytesPerSec || 0), 0);
  const foregroundItems = [...uploadQueue, ...downloadQueue].filter(item =>
    ['pending', 'uploading', 'downloading', 'encrypting', 'decrypting', 'verifying'].includes(item.status)
  );
  const aggregateTransferProgress = foregroundItems.length > 0
    ? Math.round(foregroundItems.reduce((sum, item) => sum + (item.progress || 0), 0) / foregroundItems.length)
    : 0;

  useEffect(() => {
    if (!isAndroid) return;
    const hasRunningTransfers = [...uploadQueue, ...downloadQueue]
      .some(item => ['pending', 'uploading', 'downloading', 'encrypting', 'decrypting', 'verifying'].includes(item.status));
    if (hasRunningTransfers && !transferServiceRunningRef.current) {
      transferServiceRunningRef.current = true;
      void invoke('cmd_start_foreground_service').catch(() => {
        transferServiceRunningRef.current = false;
      });
    } else if (!hasRunningTransfers && settingsLoaded && transferServiceRunningRef.current) {
      transferServiceRunningRef.current = false;
      void invoke('cmd_stop_foreground_service').catch(() => undefined);
    }
  }, [downloadQueue, isAndroid, settingsLoaded, uploadQueue]);

  useEffect(() => {
    if (!isAndroid || !transferServiceRunningRef.current) return;
    transferNotificationStateRef.current = {
      active: foregroundItems.length,
      progress: aggregateTransferProgress,
      speed: Math.round(aggregateTransferSpeed),
      paused: foregroundItems.length === 0 && pausedUploadCount + pausedDownloadCount > 0,
    };
    if (transferNotificationTimerRef.current !== null) return;
    transferNotificationTimerRef.current = window.setTimeout(() => {
      transferNotificationTimerRef.current = null;
      void invoke('cmd_update_foreground_service', transferNotificationStateRef.current).catch(() => undefined);
    }, 750);
  }, [aggregateTransferProgress, aggregateTransferSpeed, foregroundItems.length, isAndroid, pausedDownloadCount, pausedUploadCount]);

  useEffect(() => () => {
    if (transferNotificationTimerRef.current !== null) {
      window.clearTimeout(transferNotificationTimerRef.current);
      transferNotificationTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isAndroid) return;
    const applyTransferAction = (action: string) => {
      if (action === 'pause' || action === 'timeout') {
        pauseUploads();
        pauseDownloads();
        if (action === 'timeout') toast.info('Android paused long-running transfers. Open Transfers to resume.');
      } else if (action === 'resume') {
        resumeUploads();
        resumeDownloads();
      } else if (action === 'cancel') {
        cancelUploads();
        cancelDownloads();
      }
    };
    const handleTransferAction = (event: Event) => applyTransferAction((event as CustomEvent<string>).detail);
    window.addEventListener('android-transfer-action', handleTransferAction);
    void invoke<string>('cmd_get_pending_android_transfer_action')
      .then(action => { if (action) applyTransferAction(action); })
      .catch(() => undefined);
    return () => window.removeEventListener('android-transfer-action', handleTransferAction);
  }, [cancelDownloads, cancelUploads, isAndroid, pauseDownloads, pauseUploads, resumeDownloads, resumeUploads]);

  useEffect(() => () => {
    if (isAndroid && transferServiceRunningRef.current) {
      transferServiceRunningRef.current = false;
      void invoke('cmd_stop_foreground_service').catch(() => undefined);
    }
  }, [isAndroid]);

  // ── Android cached shared files ───────────────────────────────────────
  interface CachedFileEntry {
    uri: string;
    cached_path: string;
    file_name: string;
    file_size: number;
  }

  const { data: cachedFiles = [], refetch: refetchCachedFiles } = useQuery({
    queryKey: ['cached-files'],
    queryFn: () => invoke<CachedFileEntry[]>('cmd_list_cached_files'),
    enabled: isAndroid,
    refetchOnWindowFocus: true,
  });

  const handleUploadCachedFile = useCallback(async (entry: CachedFileEntry) => {
    const isCurrent = captureAction();
    setSettingsCategory(null);
    setUploadingCacheFiles(prev => new Set(prev).add(entry.cached_path));
    try {
      const result = await handleDropUpload([entry.cached_path]);
      if (!isCurrent() || result.queued === 0) return;
      await invoke('cmd_remove_cached_path', { uri: entry.uri }).catch(() => undefined);
      await refetchCachedFiles();
      toast.success(`Queued: ${entry.file_name}`);
    } catch (e) {
      toast.error(`Could not preserve the shared file for upload: ${e}`);
    } finally {
      setUploadingCacheFiles(prev => {
        const next = new Set(prev);
        next.delete(entry.cached_path);
        return next;
      });
    }
  }, [captureAction, handleDropUpload, refetchCachedFiles]);

  const handleClearCachedFiles = useCallback(async () => {
    try {
      await Promise.all(cachedFiles.map(entry =>
        invoke('cmd_remove_cached_path', { uri: entry.uri }).catch(() => {})
      ));
      refetchCachedFiles();
      toast.success('Shared files cleared');
    } catch (e) {
      toast.error(`Failed to clear: ${e}`);
    }
  }, [cachedFiles, refetchCachedFiles]);

  // Real files loader
  const [fileLoadProgress, setFileLoadProgress] = useState({ active: false, count: 0 });
  const { data: allFiles = [], isLoading, error: fileLoadError, refetch: refreshFiles } = useQuery({
    queryKey: fileQueryKey(ownerId, activeFolderId),
    queryFn: ({ signal }) => {
      if (!ownerId) throw new Error('ACCOUNT_REQUIRED');
      const key = fileQueryKey(ownerId, activeFolderId);
      return refreshFolderFiles({
        ownerId, folderId: activeFolderId, requestId: crypto.randomUUID(), signal,
        isCurrent: captureAction(), cachedFiles: queryClient.getQueryData<TelegramFile[]>(key),
        onFiles: files => queryClient.setQueryData(key, files), onProgress: setFileLoadProgress,
      });
    },
    enabled: !!store && !!ownerId,
  });

  const { data: playbackHistory = [] } = useQuery({
    queryKey: ['android-playback-history'],
    queryFn: () => invoke<AndroidPlaybackHistoryEntry[]>('cmd_get_android_playback_history'),
    enabled: isAndroid && activeTab === 'files',
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    if (!isAndroid) return;
    const refreshHistory = () => void queryClient.invalidateQueries({ queryKey: ['android-playback-history'] });
    window.addEventListener('android-playback-history-change', refreshHistory);
    return () => window.removeEventListener('android-playback-history-change', refreshHistory);
  }, [isAndroid, queryClient]);
  const continueWatching = useMemo(() => {
    const folderKey = String(activeFolderId ?? 'home');
    return playbackHistory.flatMap(entry => {
      if (entry.completed || entry.positionMs < 10_000 || !entry.mediaId.startsWith(`${folderKey}:`)) return [];
      const messageId = Number(entry.mediaId.slice(folderKey.length + 1));
      const file = allFiles.find(candidate => candidate.id === messageId);
      if (!file) return [];
      const progress = entry.durationMs > 0 ? Math.min(100, Math.round(entry.positionMs / entry.durationMs * 100)) : 0;
      return [{ entry, file, progress }];
    }).slice(0, 5);
  }, [activeFolderId, allFiles, playbackHistory]);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [renameTarget, setRenameTarget] = useState<TelegramFile | null>(null);
  const { handleDelete: handleDeleteOp, handleBulkDelete, handleBulkDownload, handleBulkMove, handleRenameFile: renameOwnedFile } = useFileOperations(activeFolderId, selectedIds, setSelectedIds, allFiles, queueBulkDownload, ownerId);

  const activeFolder = activeFolderId === null
    ? t('common.saved_messages')
    : folders.find(f => f.id === activeFolderId)?.name || t('common.files');


  const openMobileSupporter = useCallback(() => {
    setSupporterOfferTrigger(null);
    setActiveTab('settings');
    setSettingsCategory('license');
  }, []);

  const showSupporterOffer = useCallback((trigger: SupporterPromptTrigger) => {
    if (!settingsLoaded || !settings.driveTourSeen) return;
    if (!shouldShowSupporterPrompt(supporterStatus, settings.supporterPromptLastShownAt)) return;
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
    if (playingFile || pdfFile || previewFile || shareFile || bulkShareLinks || showHelp
      || folderActionMenu || renameFolder || isSidebarOpen || settingsCategory) return;

    updateSetting('supporterPromptLastShownAt', Date.now());
    setSupporterOfferTrigger(trigger);
  }, [
    bulkShareLinks,
    folderActionMenu,
    isSidebarOpen,
    pdfFile,
    playingFile,
    previewFile,
    renameFolder,
    settings.driveTourSeen,
    settings.supporterPromptLastShownAt,
    settingsLoaded,
    shareFile,
    showHelp,
    settingsCategory,
    supporterStatus,
    updateSetting,
  ]);

  useEffect(() => {
    if (supporterStatus.ad_free) setSupporterOfferTrigger(null);
  }, [supporterStatus.ad_free]);

  useEffect(() => {
    const handleValueMoment = (event: Event) => {
      const moment = (event as CustomEvent<{ moment?: SupporterPromptTrigger }>).detail?.moment;
      if (moment === 'upload_completed' || moment === 'download_completed') {
        showSupporterOffer(moment);
      }
    };
    window.addEventListener(SUPPORTER_VALUE_MOMENT_EVENT, handleValueMoment);
    return () => window.removeEventListener(SUPPORTER_VALUE_MOMENT_EVENT, handleValueMoment);
  }, [showSupporterOffer]);

  const handleFolderVisibilityToggle = useCallback(async (folder: TelegramFolder) => {
    const isPublic = folder.is_public || !!folder.username;
    if (isPublic) {
      // Make private
      try {
        await handleFolderToggleVisibility(folder.id, false);
      } catch { /* error already toasted */ }
    } else {
      // Make public — prompt for optional username
      const defaultUsername = folder.name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30);
      const username = prompt(`Make "${folder.name}" public. Enter a username (leave empty for auto-generated):`, defaultUsername)?.trim();
      if (username === undefined) return; // cancelled
      try {
        await handleFolderToggleVisibility(folder.id, true, username || undefined);
      } catch { /* error already toasted */ }
    }
  }, [handleFolderToggleVisibility]);

  const handleFolderShareInvite = useCallback(async (folder: TelegramFolder) => {
    try {
      const info = await handleExportFolderInvite(folder.id);
      try {
        await copyToClipboard(info.link);
        toast.success(i18n.t('navigation_copy.invite_copied', { link: info.link }));
      } catch (e) {
        toast.error(i18n.t('navigation_copy.clipboard_error', { error: String(e) }));
      }
    } catch { /* backend error already toasted in hook */ }
  }, [handleExportFolderInvite]);

  const buildFolderActions = useCallback((folder: TelegramFolder): ActionItem[] => {
    const isPublic = folder.is_public || !!folder.username;
    return [
      {
        label: 'Rename',
        icon: <Pencil className="w-4 h-4" />,
        onClick: () => {
          setFolderActionMenu(null);
          setRenameFolder({ id: folder.id, name: folder.name });
        },
      },
      {
        label: isPublic ? 'Make Private' : 'Make Public',
        icon: isPublic ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />,
        onClick: () => handleFolderVisibilityToggle(folder),
      },
      {
        label: 'Copy Invite Link',
        icon: <Link className="w-4 h-4" />,
        onClick: () => handleFolderShareInvite(folder),
      },
      {
        label: 'Delete',
        icon: <Trash2 className="w-4 h-4" />,
        onClick: () => handleFolderDelete(folder.id, folder.name),
        destructive: true,
      },
    ];
  }, [handleFolderDelete, handleFolderVisibilityToggle, handleFolderShareInvite]);

  const handleSelectAll = useCallback(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    const visibleFiles = query ? allFiles.filter(file => file.name.toLocaleLowerCase().includes(query)) : allFiles;
    const allVisibleSelected = visibleFiles.length > 0 && visibleFiles.every(file => selectedIds.includes(file.id));
    setSelectedIds(allVisibleSelected ? [] : visibleFiles.map(file => file.id));
  }, [selectedIds, allFiles, searchQuery]);

  const handleClearSelection = useCallback(() => setSelectedIds([]), []);

  const handleToggleSelection = useCallback((id: number) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  }, []);

  const handleDownload = useCallback((file: TelegramFile) => {
    queueDownload(file.id, file.name, activeFolderId);
  }, [queueDownload, activeFolderId]);

  const handleDeleteFile = useCallback((file: TelegramFile) => {
    handleDeleteOp(file.id);
  }, [handleDeleteOp]);

  const handlePreview = useCallback((file: TelegramFile) => {
    if (file.type === 'folder') {
      setActiveFolderId(file.id);
    } else if (isMediaFile(file.name, file.mime_type)) {
      setPlayingFile(file);
    } else if (isPdfFile(file.name)) {
      setPdfFile(file);
    } else if (isImageFile(file.name)) {
      setPreviewFile(file);
    } else {
      toast.info(`Preview not supported for ${file.name}`);
    }
  }, []);

  const handleKeepOffline = useCallback(async (file: TelegramFile) => {
    const isCurrent = captureAction();
    const toastId = toast.loading(`Saving ${file.name} for offline use…`);
    const folderId = file.folder_id ?? activeFolderId;
    try {
      await invoke('cmd_get_preview', { messageId: file.id, folderId });
      if (!isCurrent()) { toast.dismiss(toastId); return; }
      await invoke('cmd_set_preview_pinned', { messageId: file.id, folderId, pinned: true });
      if (!isCurrent()) { toast.dismiss(toastId); return; }
      await Promise.all([refetchOfflineCache(), queryClient.invalidateQueries({ queryKey: fileQueryKey(ownerId, activeFolderId) })]);
      toast.success(`${file.name} will be kept offline`, { id: toastId });
    } catch (error) {
      if (isCurrent()) toast.error(`Could not keep this file offline: ${error}`, { id: toastId });
      else toast.dismiss(toastId);
    }
  }, [activeFolderId, captureAction, ownerId, queryClient, refetchOfflineCache]);

  const handleRemoveOffline = useCallback(async (file: TelegramFile) => {
    const isCurrent = captureAction();
    const folderId = file.folder_id ?? activeFolderId;
    try {
      await invoke('cmd_set_preview_pinned', { messageId: file.id, folderId, pinned: false });
      if (!isCurrent()) return;
      await invoke('cmd_delete_preview_for_message', { messageId: file.id, folderId });
      if (!isCurrent()) return;
      await Promise.all([refetchOfflineCache(), queryClient.invalidateQueries({ queryKey: fileQueryKey(ownerId, activeFolderId) })]);
      toast.success(`Removed the offline copy of ${file.name}`);
    } catch (error) {
      if (isCurrent()) toast.error(`Could not remove the offline copy: ${error}`);
    }
  }, [activeFolderId, captureAction, ownerId, queryClient, refetchOfflineCache]);

  const handleRenameFile = useCallback((file: TelegramFile) => setRenameTarget(file), []);

  const handleBulkShare = useCallback(async () => {
    const files = allFiles.filter(file => selectedIds.includes(file.id) && file.type !== 'folder');
    await createBulkShares(files, () => setSelectedIds([]));
  }, [allFiles, createBulkShares, selectedIds]);

  // ── Copy Telegram native t.me link ────────────────────────────────────
  const handleCopyTelegramLink = useCallback((file: TelegramFile) => {
    const folder = folders.find(f => f.id === file.folder_id) || folders.find(f => f.id === activeFolderId);
    const username = folder?.username || (folder as any)?.chat?.username || (folder as any)?.channel?.username;
    if (!username) {
      toast.error(i18n.t('navigation_copy.public_only'));
      return;
    }
    const url = `https://t.me/${username}/${file.id}`;
    navigator.clipboard.writeText(url).then(() => {
      toast.success(i18n.t("notifications.telegram_link_copied"));
    }).catch(() => {
      toast.error(i18n.t("notifications.copy_link_failed"));
    });
  }, [folders, activeFolderId]);

  const matchingFiles = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return query ? allFiles.filter(file => file.name.toLocaleLowerCase().includes(query)) : allFiles;
  }, [allFiles, searchQuery]);
  const previousOwner = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (previousOwner.current !== null && previousOwner.current !== ownerId) {
      setSelectedIds([]); setSearchQuery(''); setSettingsCategory(null); setActiveTab('files');
      setPlayingFile(null); setPreviewFile(null); setPdfFile(null); setRenameTarget(null);
      setFolderActionMenu(null); setRenameFolder(null); setIsSidebarOpen(false); setShowCreateFolder(false);
      setFileLoadProgress({ active: false, count: 0 });
    }
    previousOwner.current = ownerId;
  }, [ownerId]);
  useEffect(() => {
    setSelectedIds([]);
    setSearchQuery('');
  }, [activeFolderId]);
  const categoryLabel = (category: MobileSettingsCategory) => category === 'license' ? t('supporter_license.nav_title')
    : category === 'diagnostics' ? t('common.diagnostics')
    : category === 'android-transfers' ? `Android · ${t('common.transfers')}`
    : category === 'android-media' ? `Android · ${t('playback.title')}`
    : category === 'android-privacy' ? `Android · ${t('settings.tab_privacy')}`
    : category === 'offline' ? t('common.offline_files')
    : category === 'shared-files' ? t('settings.shared_files', { count: cachedFiles.length })
    : t(`settings.tab_${category}`);

  useEffect(() => {
    if (!isAndroid) return;
    const androidWindow = window as typeof window & { __telegramDriveHandleAndroidBack?: () => boolean };
    androidWindow.__telegramDriveHandleAndroidBack = () => {
      if (supporterOfferTrigger) { setSupporterOfferTrigger(null); return true; }
      if (playingFile) { setPlayingFile(null); return true; }
      if (pdfFile) { setPdfFile(null); return true; }
      if (previewFile) { setPreviewFile(null); return true; }
      if (shareFile) { setShareFile(null); return true; }
      if (bulkShareLinks) { setBulkShareLinks(null); return true; }
      if (showHelp) { setShowHelp(false); return true; }
      if (folderActionMenu) { setFolderActionMenu(null); return true; }
      if (renameFolder) { setRenameFolder(null); return true; }
      if (isSidebarOpen) { setIsSidebarOpen(false); return true; }
      if (settingsCategory) { setSettingsCategory(null); return true; }
      if (selectedIds.length > 0) { setSelectedIds([]); return true; }
      if (activeTab !== 'files') { setActiveTab('files'); return true; }
      if (activeFolderId !== null) { setActiveFolderId(null); return true; }
      return false;
    };
    return () => { delete androidWindow.__telegramDriveHandleAndroidBack; };
  }, [activeFolderId, activeTab, bulkShareLinks, folderActionMenu, isAndroid, isSidebarOpen, pdfFile, playingFile, previewFile, renameFolder, selectedIds.length, setActiveFolderId, shareFile, showHelp, supporterOfferTrigger, settingsCategory]);

  return (
    <div className={`auth-gradient absolute inset-0 flex flex-col overflow-hidden font-sans text-app-text ${isTelevision ? 'tv-shell' : ''}`}>
      <header className="z-30 shrink-0 border-b border-app-border-subtle bg-app-surface/85 pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-app-accent-soft ring-1 ring-inset ring-app-border-subtle">
              <img src="/logo.svg" className="h-5 w-5 shrink-0" alt="" aria-hidden="true" />
            </span>
            {profiles?.profiles.length ? <div className="min-w-0 [&>button]:min-h-11"><Suspense fallback={<span className="truncate text-sm font-semibold">{t('common.app_title')}</span>}><LazyAccountTrigger ownerId={ownerId ?? undefined} onLogout={handleLogout} /></Suspense></div> : <h1 className="truncate text-base font-semibold tracking-tight">{t('common.app_title')}</h1>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button type="button" className="quiet-control flex min-h-11 min-w-11 items-center justify-center rounded-full text-app-text-secondary" aria-label={t('ui_copy.help_faq')}><MoreVertical className="h-5 w-5" /></button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setShowHelp(true)}>{t('ui_copy.help_faq')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { setActiveTab('settings'); setSettingsCategory('privacy'); }}>{t('settings.tab_privacy')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { void handleLogout(); }}>{t('common.logout')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main ref={scrollRootRef} className="min-h-0 flex-1 overflow-y-auto px-4 pt-3.5 pb-[calc(8.5rem+env(safe-area-inset-bottom,0px))] sm:px-6">
        {activeTab === 'files' && fileLoadProgress.active && <p role="status" className="mb-3 text-xs text-app-text-secondary">{t('common.syncing')} · {t('workspace.result_count', { count: fileLoadProgress.count })}</p>}
        {activeTab === 'files' && (
          fileLoadError ? <div role="alert" className="mac-pref-card flex flex-col items-start gap-3 p-5 text-sm text-app-text-secondary"><p>{t('common.operation_failed')}</p><button type="button" onClick={() => void refreshFiles()} className="quiet-control min-h-11 rounded-full border border-app-border px-4">{t('common.retry')}</button></div> : <div className="space-y-3.5">
            <div className="space-y-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <button type="button" onClick={() => setIsSidebarOpen(true)} className="mac-chrome-btn flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full px-3.5 text-start text-[15px] font-semibold text-app-text" aria-label={t('ui_copy.open_folders')}>
                  <Folder className="h-4 w-4 shrink-0 text-app-accent" /><span className="truncate"><bdi>{activeFolder}</bdi></span><ChevronDown className="ms-auto h-4 w-4 shrink-0 text-app-text-tertiary" />
                </button>
                <button type="button" onClick={handleSyncFolders} disabled={isSyncing} className="mac-chrome-btn flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-app-text-secondary" aria-label={t('common.sync')}><RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} /></button>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="mobile-file-search" className="sr-only">{t('common.search_placeholder')}</label>
                <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute start-3.5 top-3.5 h-4 w-4 text-app-text-tertiary" aria-hidden="true" /><input id="mobile-file-search" type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder={t('common.search_placeholder')} className="min-h-11 w-full rounded-full border border-app-border bg-app-surface pe-3.5 ps-10 text-base outline-none focus-visible:ring-2 focus-visible:ring-app-accent" /></div>
                <button type="button" onClick={handleManualUpload} className="mac-primary-btn quiet-control flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold text-app-accent-contrast hover:brightness-105"><UploadCloud className="h-4 w-4" />{t('common.upload')}</button>
              </div>
            </div>

            {continueWatching.length > 0 && (
              <section className="border-b border-app-border py-3" aria-labelledby="continue-watching-title">
                <h2 id="continue-watching-title" className="mb-2 text-sm font-medium text-app-text">{t('playback.title')}</h2>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {continueWatching.map(({ entry, file, progress }) => (
                    <button key={entry.mediaId} type="button" onClick={() => setPlayingFile(file)} className="quiet-control min-h-11 w-44 shrink-0 border-s-2 border-app-border px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-app-accent">
                      <span className="block truncate text-sm font-medium text-app-text">{settings.androidPrivateMediaMetadata ? file.name : entry.title}</span>
                      <span className="mt-1 block text-xs text-app-text-secondary">Resume at {Math.floor(entry.positionMs / 60_000)}:{String(Math.floor(entry.positionMs / 1000) % 60).padStart(2, '0')}</span>
                      <span className="mt-2 block h-1 overflow-hidden bg-app-border"><span className="block h-full bg-app-accent" style={{ width: `${progress}%` }} /></span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Dynamic Real File List */}
            <TouchFileList
              files={matchingFiles}
              isLoading={isLoading && allFiles.length === 0}
              onDownload={handleDownload}
              onDelete={handleDeleteFile}
              onPreview={handlePreview}
              onRename={handleRenameFile}
              onShare={setShareFile}
              onCopyTelegramLink={handleCopyTelegramLink}
              onKeepOffline={handleKeepOffline}
              onRemoveOffline={handleRemoveOffline}
              onBulkShare={handleBulkShare}
              selectedIds={selectedIds}
              onToggleSelection={handleToggleSelection}
              onSelectAll={handleSelectAll}
              onClearSelection={handleClearSelection}
              onBulkDelete={handleBulkDelete}
              onBulkDownload={handleBulkDownload}
              onBulkMove={handleBulkMove}
              folders={folders}
              activeFolderId={activeFolderId}
              scrollElementRef={scrollRootRef}
              disableVirtualization={isTelevision}
            />
          </div>
        )}

        {activeTab === 'downloads' && (
          <div className="space-y-4" aria-label={i18n.t('common.transfers')}>
            <div className="border-b border-app-border pb-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-app-text">{i18n.t("common.transfers")}</h2>
                  <p className="mt-2 text-xs text-app-text-secondary">
                    {activeUploadCount + activeDownloadCount > 0
                      ? `${activeUploadCount + activeDownloadCount} active${aggregateTransferSpeed > 0 ? ` · ${formatBytes(aggregateTransferSpeed)}/s` : ''}`
                      : networkWaitingCount > 0
                        ? `${networkWaitingCount} waiting for network`
                      : pausedUploadCount + pausedDownloadCount > 0
                        ? `${pausedUploadCount + pausedDownloadCount} paused`
                        : 'Queue is up to date'}
                  </p>
                </div>
                {uploadQueue.length + downloadQueue.length > 0 && activeUploadCount + activeDownloadCount === 0 && pausedUploadCount + pausedDownloadCount === 0 && (
                  <CheckCircle2 className="h-6 w-6 text-app-text-secondary" aria-hidden="true" />
                )}
              </div>
            </div>

            {([
              {
                title: 'Uploads', icon: UploadCloud, items: uploadQueue,
                active: activeUploadCount, paused: pausedUploadCount,
                pause: pauseUploads, resume: resumeUploads, cancelAll: cancelUploads,
                clear: clearUploads,
                cancel: cancelUpload, retry: retryUpload,
              },
              {
                title: 'Downloads', icon: Download, items: downloadQueue,
                active: activeDownloadCount, paused: pausedDownloadCount,
                pause: pauseDownloads, resume: resumeDownloads, cancelAll: cancelDownloads,
                clear: clearDownloads, cancel: cancelDownload, retry: retryDownload,
              },
            ] as const).map(section => (
              <section key={section.title}>
                <header className="flex items-center justify-between gap-3 border-b border-app-border py-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-app-text"><section.icon className="h-4 w-4 text-app-text-secondary" aria-hidden="true" />{section.title}</h3>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><button type="button" className="quiet-control flex min-h-11 min-w-11 items-center justify-center text-app-text-secondary" aria-label={t('common.action_name', { action: t('ui_copy.file_actions'), name: section.title })}><MoreVertical className="h-4 w-4" /></button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {section.active > 0 && <DropdownMenuItem onSelect={section.pause}><Pause className="h-4 w-4" />{t('activity.pause')}</DropdownMenuItem>}
                      {section.paused > 0 && <DropdownMenuItem onSelect={section.resume}><Play className="h-4 w-4" />{t('activity.resume')}</DropdownMenuItem>}
                      {section.active > 0 && <DropdownMenuItem onSelect={section.cancelAll} className="text-app-danger">{t('common.cancel')}</DropdownMenuItem>}
                      <DropdownMenuItem onSelect={section.clear}>{t('settings.clear')}</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </header>
                {section.items.length === 0 ? (
                  <p className="py-8 text-center text-sm text-app-text-secondary">No {section.title.toLowerCase()} yet.</p>
                ) : section.items.map(item => {
                  const name = 'filename' in item ? item.filename : (item.url || item.path).split(/[\\/]/).pop() || item.path;
                  const canCancel = ['pending', 'paused', 'waiting_for_network', 'waiting_for_unlock', 'error', 'cooldown', 'uploading', 'downloading', 'encrypting', 'decrypting', 'verifying'].includes(item.status);
                  const canRetry = ['error', 'cancelled', 'waiting_for_unlock'].includes(item.status);
                  return (
                    <div key={item.id} className="border-b border-app-border py-3">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-app-text">{name}</p><p className="mt-1 text-xs capitalize text-app-text-secondary">{t(`activity.status_${item.status === 'success' ? 'completed' : item.status === 'error' ? 'failed' : item.status}`)}{item.speedBytesPerSec ? ` · ${formatBytes(item.speedBytesPerSec)}/s` : ''}</p></div>
                        {canCancel && <button type="button" onClick={() => section.cancel(item.id)} className="quiet-control flex min-h-11 min-w-11 items-center justify-center text-app-text-secondary" aria-label={i18n.t('common.action_name', { action: i18n.t('common.cancel'), name })}><X className="h-4 w-4" aria-hidden="true" /></button>}
                        {canRetry && <button type="button" onClick={() => void section.retry(item.id)} className="quiet-control flex min-h-11 min-w-11 items-center justify-center text-app-text-secondary" aria-label={i18n.t('common.action_name', { action: i18n.t('common.retry'), name })}><RotateCcw className="h-4 w-4" aria-hidden="true" /></button>}
                      </div>
                      <MobileTransferProgress item={item} name={name} />
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        )}

        {activeTab === 'settings' && (
          <section className="mx-auto w-full max-w-3xl" aria-labelledby="mobile-settings-title">
            <h2 id="mobile-settings-title" className="mb-4 text-2xl font-semibold">{t('common.settings')}</h2>
            <div className="divide-y divide-app-border">
              {([...sharedSettingsCategories, 'diagnostics', 'offline', ...(isAndroid ? ['android-transfers', 'android-media', 'android-privacy', 'shared-files'] : [])] as MobileSettingsCategory[]).map(category => (
                <button key={category} type="button" onClick={() => setSettingsCategory(category)} className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-start text-sm font-medium hover:bg-app-hover"><span>{categoryLabel(category)}</span><ChevronRight className="h-4 w-4 shrink-0 text-app-text-tertiary rtl:rotate-180" /></button>
              ))}
              <button type="button" onClick={() => setShowHelp(true)} className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-start text-sm font-medium">{t('ui_copy.help_faq')}<ChevronRight className="h-4 w-4 text-app-text-tertiary rtl:rotate-180" /></button>
            </div>
            <button type="button" onClick={handleLogout} className="quiet-control mt-6 flex min-h-11 items-center gap-2 px-3 text-sm text-app-danger"><LogOut className="h-4 w-4" />{t('common.logout')}</button>
          </section>
        )}
      </main>
      <Sheet open={settingsCategory !== null} onOpenChange={open => { if (!open) setSettingsCategory(null); }}>
        <SheetContent side="bottom" className="h-[92dvh] max-h-[92dvh] overflow-y-auto">
          <SheetHeader><SheetTitle>{settingsCategory ? categoryLabel(settingsCategory) : t('common.settings')}</SheetTitle><SheetDescription className="sr-only">{t('common.settings')}</SheetDescription></SheetHeader>
          {settingsCategory && sharedSettingsCategories.includes(settingsCategory as SettingsTab) ? (
            <LazyFeatureBoundary><LazySettingsPage key={`${ownerId}:${settingsCategory}`} ownerId={ownerId} isOpen onClose={() => setSettingsCategory(null)} presentation="section" initialTab={settingsCategory as SettingsTab} focusSupporter={settingsCategory === 'license'} /></LazyFeatureBoundary>
          ) : settingsCategory === 'diagnostics' ? (
            <div className="space-y-5 p-5 text-sm">
              <p className="flex items-center justify-between gap-3"><span>{t('common.status')}</span><span className={isConnected ? 'text-app-text' : 'text-app-danger'}>{isConnected ? t('common.connected_telegram') : t('settings.offline')}</span></p>
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{t('common.ping')}</p><p className="mt-1 text-xs text-app-text-secondary">{latencyMs === null ? t('settings.not_tested') : latencyMs >= 0 ? `${latencyMs} ms` : t('settings.offline')}</p></div><button type="button" onClick={handleCheckLatency} disabled={checkingLatency} className="quiet-control min-h-11 border border-app-border px-3">{checkingLatency ? t('settings.testing') : t('settings.check_ping')}</button></div>
              {bandwidth && <div><p className="mb-3 font-mono text-xs">↑ {formatBytes(bandwidth.up_bytes)} · ↓ {formatBytes(bandwidth.down_bytes)}</p><BandwidthWidget bandwidth={bandwidth} /></div>}
              <button type="button" onClick={() => void handleCopyDiagnostics()} disabled={copyingDiagnostics} className="quiet-control min-h-11 border border-app-border px-3">{copyingDiagnostics ? t('common.loading') : t('settings.copy_diagnostics')}</button>
            </div>
          ) : settingsCategory === 'offline' ? (
            <div className="space-y-4 p-5 text-sm">
              <p className="leading-6 text-app-text-secondary">{t('settings.offline_cache_desc')}</p>
              <p className="font-mono text-xs">{offlineCache ? t('settings.offline_cache_usage', { count: offlineCache.file_count, used: formatBytes(offlineCache.total_bytes), limit: formatBytes(offlineCache.max_bytes) }) : t('common.loading')}</p>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={() => void refetchOfflineCache()} disabled={offlineCacheLoading} className="quiet-control min-h-11 border border-app-border px-3">{t('settings.refresh_offline_cache')}</button><button type="button" onClick={() => void clearOfflineCache()} disabled={!offlineCache?.file_count || offlineCacheLoading} className="quiet-control min-h-11 px-3 text-app-danger">{t('settings.clear')}</button></div>
            </div>
          ) : settingsCategory === 'android-transfers' ? (
            <div className="p-5">
              <p className="mb-3 text-sm leading-6 text-app-text-secondary">Saved queues resume after reopening. Android will notify you after a reboot or process interruption.</p>
              <MobileSettingToggle checked={settings.androidWifiOnlyTransfers} label="Wi-Fi only" description="Wait for an unmetered network before uploading or downloading." onChange={() => updateSetting('androidWifiOnlyTransfers', !settings.androidWifiOnlyTransfers)} />
              <MobileSettingToggle checked={settings.androidAllowRoaming} label="Allow roaming" description="Disabled by default to prevent unexpected carrier charges." onChange={() => updateSetting('androidAllowRoaming', !settings.androidAllowRoaming)} />
              <MobileSettingToggle checked={settings.androidRequireCharging} label="Require charging" description="Only run queued transfers while external power is connected." onChange={() => updateSetting('androidRequireCharging', !settings.androidRequireCharging)} />
              <MobileSettingToggle checked={settings.androidPauseOnLowBattery} label="Pause on low battery" description="Wait when battery is 15% or lower unless the device is charging." onChange={() => updateSetting('androidPauseOnLowBattery', !settings.androidPauseOnLowBattery)} />
              <label className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"><span>Free-space reserve<span className="mt-1 block text-xs text-app-text-secondary">Downloads never consume this reserve.</span></span><select value={settings.androidMinimumFreeStorageGb} onChange={event => updateSetting('androidMinimumFreeStorageGb', Number(event.target.value))} className="min-h-11 rounded-control border border-app-border bg-app-surface px-3">{[1, 2, 5, 10].map(value => <option key={value} value={value}>{value} GB</option>)}</select></label>
              {!transferAllowed && <p className="text-sm leading-6 text-app-text-secondary">{transferWaitingReason}</p>}
              {androidTransferEnvironment?.backgroundRestricted && <p className="mt-2 text-sm leading-6 text-app-text-secondary">Android battery settings currently restrict this app. Transfers will recover from the saved queue when you reopen it.</p>}
            </div>
          ) : settingsCategory === 'android-media' ? (
            <div className="p-5">
              <MobileSettingToggle checked={settings.androidPrivateMediaMetadata} label="Private system metadata" description="Show “Private media” instead of filenames on the lock screen, Bluetooth devices, and system controls." onChange={() => updateSetting('androidPrivateMediaMetadata', !settings.androidPrivateMediaMetadata)} />
              <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-2">
                <label className="text-sm">{t('playback.speed_label')}<select value={settings.androidPlaybackSpeed} onChange={event => updateSetting('androidPlaybackSpeed', Number(event.target.value))} className="mt-2 min-h-11 w-full rounded-control border border-app-border bg-app-surface px-3">{[0.5, 0.75, 1, 1.25, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
                <label className="text-sm">Movie orientation<select value={settings.androidMediaOrientation} onChange={event => updateSetting('androidMediaOrientation', event.target.value as 'auto' | 'landscape' | 'portrait')} className="mt-2 min-h-11 w-full rounded-control border border-app-border bg-app-surface px-3"><option value="auto">{t('settings.auto')}</option><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label>
                <label className="text-sm">Subtitle size<select value={settings.androidSubtitleScale} onChange={event => updateSetting('androidSubtitleScale', Number(event.target.value))} className="mt-2 min-h-11 w-full rounded-control border border-app-border bg-app-surface px-3"><option value={0.8}>Small</option><option value={1}>Default</option><option value={1.25}>Large</option><option value={1.5}>Extra large</option></select></label>
                <label className="text-sm">Offline cache<select value={settings.androidMediaCacheMaxGb} onChange={event => updateSetting('androidMediaCacheMaxGb', Number(event.target.value))} className="mt-2 min-h-11 w-full rounded-control border border-app-border bg-app-surface px-3">{[0.5, 1, 2, 5, 10, 25].map(value => <option key={value} value={value}>{value} GB</option>)}</select></label>
              </div>
              <p className="text-xs leading-5 text-app-text-secondary">Audio/subtitle track selection and playback speed are also available from the player controls. Playback position is saved per file.</p>
            </div>
          ) : settingsCategory === 'android-privacy' ? (
            <div className="p-5">
              <MobileSettingToggle checked={settings.androidBiometricLock} label="Biometric or device lock" description="Require a biometric, PIN, pattern, or device password after Telegram Drive has been in the background." onChange={() => void handleBiometricLockToggle()} />
              <MobileSettingToggle checked={settings.androidPrivacyScreen} label="Block screenshots & Recents previews" description="Use Android FLAG_SECURE for the app and sensitive in-app media." onChange={() => updateSetting('androidPrivacyScreen', !settings.androidPrivacyScreen)} />
              <label className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"><span>Lock after backgrounding<span className="mt-1 block text-xs text-app-text-secondary">Applies when device lock is enabled.</span></span><select value={settings.androidLockAfterBackgroundMinutes} onChange={event => updateSetting('androidLockAfterBackgroundMinutes', Number(event.target.value))} disabled={!settings.androidBiometricLock} className="min-h-11 rounded-control border border-app-border bg-app-surface px-3 disabled:opacity-50"><option value={0}>Immediately</option><option value={1}>1 minute</option><option value={5}>5 minutes</option><option value={15}>15 minutes</option><option value={60}>1 hour</option></select></label>
            </div>
          ) : settingsCategory === 'shared-files' ? (
            <div className="divide-y divide-app-border px-5 pb-5">
              {cachedFiles.map(entry => <div key={entry.cached_path} className="flex min-w-0 flex-wrap items-center gap-3 py-4"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium"><bdi>{entry.file_name}</bdi></p><p className="mt-1 text-xs text-app-text-secondary">{formatBytes(entry.file_size)}</p></div><button type="button" onClick={() => void handleUploadCachedFile(entry)} disabled={uploadingCacheFiles.has(entry.cached_path) || !ownerId} className="quiet-control min-h-11 shrink-0 border border-app-border px-3 text-sm disabled:opacity-50">{uploadingCacheFiles.has(entry.cached_path) ? t('settings.uploading') : t('common.upload')}</button></div>)}
              {cachedFiles.length > 0 ? <button type="button" onClick={() => void handleClearCachedFiles()} className="quiet-control min-h-11 px-3 text-sm text-app-danger">{t('settings.clear_shared_files')}</button> : <p className="py-8 text-center text-sm text-app-text-secondary">{t('settings.shared_files', { count: 0 })}</p>}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader><SheetTitle>{t('ui_copy.open_folders')}</SheetTitle><SheetDescription className="sr-only">{t('ui_copy.open_folders')}</SheetDescription></SheetHeader>
        {/* Scrollable Folder List */}
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-4 py-3" aria-label={t('ui_copy.open_folders')}>
          <button
            onClick={() => {
              setActiveFolderId(null);
              setIsSidebarOpen(false);
            }}
            className={`quiet-control flex min-h-12 w-full items-center justify-between px-3 text-start text-sm ${activeFolderId === null ? 'bg-app-selected font-medium text-app-accent' : 'text-app-text-secondary hover:bg-app-hover'}`}
          >
            <span>{i18n.t("common.saved_messages")}</span>
          </button>

          {folders.map(folder => {
            const isPublic = folder.is_public || !!folder.username;
            return (
            <div key={folder.id} className="flex items-center gap-1">
              <button
                onClick={() => {
                  setActiveFolderId(folder.id);
                  setIsSidebarOpen(false);
                }}
                className={`quiet-control min-h-12 min-w-0 flex-1 px-3 text-start text-sm ${activeFolderId === folder.id ? 'bg-app-selected font-medium text-app-accent' : 'text-app-text-secondary hover:bg-app-hover'}`}
              >
                <span className="flex items-center gap-1.5 max-w-[150px]">
                  <span className="truncate">{folder.name}</span>
                  {isPublic ? (
                    <Globe className="h-3 w-3 shrink-0 text-app-text-tertiary" />
                  ) : (
                    <Lock className="h-3 w-3 shrink-0 text-app-text-tertiary" />
                  )}
                </span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSidebarOpen(false);
                  setFolderActionMenu(folder);
                }}
                className="quiet-control flex min-h-11 min-w-11 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-hover"
                aria-label={i18n.t('ui_copy.folder_actions')}
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
            </div>
            );
          })}
        </nav>

        {/* Action Panel & Connection Status */}
        <div className="space-y-3 border-t border-app-border px-4 py-3">
          <BandwidthWidget bandwidth={bandwidth ?? null} />
          <button
            onClick={() => { setIsSidebarOpen(false); setShowCreateFolder(true); }}
            className="quiet-control flex min-h-11 w-full items-center justify-center gap-2 border border-app-border py-2.5 text-sm text-app-text-secondary hover:bg-app-hover"
          >
            + {i18n.t('common.create_folder')}
          </button>
          <div className="flex items-center gap-2 text-xs text-app-text-secondary">
            <span className={`h-1.5 w-1.5 rounded-full ${isConnected ? 'bg-app-accent' : 'bg-app-danger'}`} />
            <span>{isConnected ? i18n.t("settings.proxy_status_connected") : i18n.t("settings.offline")}</span>
          </div>
        </div>
        </SheetContent>
      </Sheet>

      {/* Folder action popover (replaces swipe-to-reveal) */}
      {folderActionMenu && (
        <ActionPopover
          title={folderActionMenu.name}
          actions={buildFolderActions(folderActionMenu)}
          onClose={() => setFolderActionMenu(null)}
        />
      )}

      {/* Rename folder bottom sheet */}
      {renameFolder && (
        <RenameFolderSheet
          folderId={renameFolder.id}
          currentName={renameFolder.name}
          onRename={handleFolderRename}
          onClose={() => setRenameFolder(null)}
        />
      )}

      {/* Persistent safe-area navigation */}
      <BottomNavBar activeTab={activeTab} setActiveTab={setActiveTab} isAndroid={isAndroid} isTelevision={isTelevision} />

      {/* Sponsor visibility keeps the existing entitlement and transfer policy. */}
      <div className={`fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-30 ${isTelevision ? 'tv-sponsor-placement' : ''}`}>
        <AdsterraBanner
          visible={adVisible}
          onSupport={openMobileSupporter}
          onManualDismiss={() => showSupporterOffer('ad_dismissed')}
        />
      </div>

      {/* Previews Overlays (Media, PDF & Images) */}
      {playingFile && (
        <LazyFeatureBoundary>
          <LazyMobileMediaPlayer
            key={playingFile.id}
            file={playingFile}
            onClose={closePlayer}
            activeFolderId={activeFolderId}
            preferences={mediaPreferences}
          />
        </LazyFeatureBoundary>
      )}
      {pdfFile && (
        <div className="fixed inset-0 z-[100] bg-telegram-bg">
          <LazyFeatureBoundary>
            <LazyPdfViewer
              file={pdfFile}
              onClose={() => setPdfFile(null)}
              activeFolderId={activeFolderId}
            />
          </LazyFeatureBoundary>
        </div>
      )}
      {previewFile && (
        <LazyFeatureBoundary>
          <LazyPreviewModal
            file={previewFile}
            activeFolderId={activeFolderId}
            onClose={() => setPreviewFile(null)}
          />
        </LazyFeatureBoundary>
      )}

      {shareFile && shareOwnerId && (
        <ShareDialog
          ownerId={shareOwnerId}
          file={shareFile}
          onClose={() => setShareFile(null)}
          folders={folders}
          activeFolderId={activeFolderId}
        />
      )}

      {showCreateFolder && <LazyFeatureBoundary><LazyCreateFolderDialog
        onClose={() => setShowCreateFolder(false)}
        onCreate={async name => { const isCurrent = captureAction(); await handleCreateFolder(name); if (!isCurrent()) throw new Error('ACCOUNT_CHANGED'); }}
      /></LazyFeatureBoundary>}

      {renameTarget && <LazyFeatureBoundary><LazyRenameFileModal
        fileName={renameTarget.name}
        localOnly={renameKind(renameTarget) === 'alias'}
        onRename={async name => { if (!await renameOwnedFile(renameTarget, name)) throw new Error('ACCOUNT_CHANGED'); }}
        onClose={() => setRenameTarget(current => current === renameTarget ? null : current)}
      /></LazyFeatureBoundary>}

      {settingsLoaded && !settings.driveTourSeen && (
        <DriveConceptTour
          onFinish={() => updateSetting('driveTourSeen', true)}
          onOpenHelp={() => { updateSetting('driveTourSeen', true); setShowHelp(true); }}
        />
      )}

      {showHelp && <LazyFeatureBoundary><LazyHelpCenterDialog onClose={() => setShowHelp(false)} /></LazyFeatureBoundary>}

      {supporterOfferTrigger && (
        <SupporterOfferDialog
          trigger={supporterOfferTrigger}
          presentation={isTelevision ? 'tv-dialog' : 'bottom-sheet'}
          onClose={() => setSupporterOfferTrigger(null)}
          onOpenSupporter={openMobileSupporter}
        />
      )}

      {/* Share results use one managed action sheet. */}
      <Sheet open={bulkShareLinks !== null} onOpenChange={open => { if (!open) setBulkShareLinks(null); }}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader><SheetTitle>{t('common.action_count', { action: t('files.share_link'), count: bulkShareLinks?.length ?? 0 })}</SheetTitle><SheetDescription className="sr-only">{t('files.share_link')}</SheetDescription></SheetHeader>
          <div className="p-5">
            {bulkShareLoading ? (
              <div className="flex flex-col items-center justify-center py-12 space-y-3">
                <Loader2 className="w-8 h-8 text-telegram-primary animate-spin" />
                <p className="text-xs text-telegram-subtext">{i18n.t('navigation_copy.generating_links')}</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
                {bulkShareLinks?.map(({ file, link }) => {
                  const isCopied = bulkShareCopied.has(link);
                  return (
                    <div
                      key={file.id}
                      className="space-y-2 border-b border-app-border py-3"
                    >
                      <p className="truncate text-sm font-medium text-app-text">{file.name}</p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          readOnly
                          value={link}
                          aria-label={t('common.action_name', { action: t('files.share_link'), name: file.name })}
                          className="min-h-11 min-w-0 flex-1 select-all truncate rounded-control border border-app-border bg-app-canvas px-2.5 text-xs text-app-text-secondary"
                        />
                        <button
                          onClick={() => handleCopyBulkLink(link)}
                          type="button"
                          aria-label={t('common.action_name', { action: t('common.copy'), name: file.name })}
                          className={`quiet-control flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-app-border ${isCopied ? 'bg-app-selected text-app-accent' : 'text-app-text-secondary hover:bg-app-hover'}`}
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                          <button
                            onClick={() => handleNativeShareBulkLink(file, link)}
                            type="button"
                            aria-label={t('common.action_name', { action: t('files.share'), name: file.name })}
                            className="quiet-control flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-app-border text-app-text-secondary hover:bg-app-hover"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              onClick={() => setBulkShareLinks(null)}
              className="quiet-control mt-3 flex min-h-11 w-full shrink-0 items-center justify-center border border-app-border px-4 text-sm text-app-text-secondary hover:bg-app-hover"
            >
              {i18n.t("settings.done")}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
