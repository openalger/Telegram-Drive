import { useCallback, useEffect, useRef, useState } from 'react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { AlertTriangle, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import type { TelegramFile } from '../../types';
import { isAudioFile, isVideoFile } from '../../utils';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/Dialog';
import { useTranslation } from 'react-i18next';
import { userFacingError } from '../../services/userFacingError';
import i18n from '../../i18n';

interface MobileMediaPlayerProps {
  file: TelegramFile;
  activeFolderId: number | null;
  onClose: () => void;
  preferences?: {
    privateMetadata: boolean;
    privacyScreen: boolean;
    orientation: 'auto' | 'landscape' | 'portrait';
    subtitleScale: number;
    playbackSpeed: number;
  };
}

interface PreviewProgress {
  message_id: number;
  folder_id: number | null;
  downloaded_bytes: number;
  total_bytes: number;
  percent: number;
}

interface StreamInfo {
  token: string;
  base_url: string;
  operation_token?: string | null;
}

export function MobileMediaPlayer({ file, activeFolderId, onClose, preferences }: MobileMediaPlayerProps) {
  const { t } = useTranslation();
  const [localPath, setLocalPath] = useState<string | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [usingDownloadFallback, setUsingDownloadFallback] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const sourceFolderId = file.folder_id === undefined ? activeFolderId : file.folder_id;
  const isVideo = isVideoFile(file.name, file.mime_type);
  const isAudio = isAudioFile(file.name, file.mime_type);

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;

    setLoading(true);
    setProgress(0);
    setError(null);
    setLocalPath(null);
    setSourceUrl(null);

    const prepareCachedMedia = async () => {
      try {
        unlisten = await listen<PreviewProgress>('preview-progress', ({ payload }) => {
          if (cancelled || payload.message_id !== file.id || payload.folder_id !== sourceFolderId) return;
          setProgress(Math.max(0, Math.min(100, payload.percent)));
        });
        if (cancelled) {
          unlisten();
          return;
        }

        const path = await invoke<string>('cmd_get_preview', {
          messageId: file.id,
          folderId: sourceFolderId,
        });
        if (cancelled) return;
        if (!path) throw new Error('Android could not prepare a local media file.');

        setLocalPath(path);
        setSourceUrl(convertFileSrc(path));
        setProgress(100);
        setLoading(false);
      } catch (prepareError) {
        if (cancelled) return;
        setError(userFacingError(prepareError, t));
        setLoading(false);
      }
    };

    const prepare = async () => {
      if ((isVideo || isAudio) && !usingDownloadFallback) {
        try {
          const streamInfo = await invoke<StreamInfo>('cmd_get_stream_info');
          if (cancelled) return;
          const folder = sourceFolderId === null ? 'home' : String(sourceFolderId);
          const credential = streamInfo.operation_token ? `&credential=${encodeURIComponent(streamInfo.operation_token)}` : '';
          const streamUrl = `${streamInfo.base_url}/stream/${folder}/${file.id}?token=${encodeURIComponent(streamInfo.token)}${credential}`;
          await invoke('cmd_open_android_stream_player', {
            streamUrl,
            title: file.name,
            mimeType: file.mime_type && file.mime_type !== 'application/octet-stream'
              ? file.mime_type
              : isVideo ? 'video/*' : 'audio/*',
            mediaId: `${sourceFolderId ?? 'home'}:${file.id}`,
            preferencesJson: JSON.stringify(preferences ?? {
              privateMetadata: true,
              privacyScreen: false,
              orientation: 'auto',
              subtitleScale: 1,
              playbackSpeed: 1,
            }),
          });
          if (!cancelled) onClose();
          return;
        } catch (streamError) {
          if (cancelled) return;
          setError(userFacingError(streamError, t));
          setLoading(false);
          return;
        }
      }
      await prepareCachedMedia();
    };

    void prepare();
    return () => {
      cancelled = true;
      unlisten?.();
      videoRef.current?.pause();
      audioRef.current?.pause();
    };
  }, [sourceFolderId, attempt, file.id, file.mime_type, file.name, isAudio, isVideo, onClose, preferences, t, usingDownloadFallback]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const downloadAndPlay = useCallback(() => {
    setUsingDownloadFallback(true);
    setAttempt(value => value + 1);
  }, []);

  const openExternally = useCallback(async () => {
    if (!localPath) return;
    try {
      await invoke('cmd_open_file_externally', { path: localPath });
    } catch (openError) {
      setError(userFacingError(openError, t));
    }
  }, [localPath]);

  const handlePlaybackError = useCallback(() => {
    setError('This file was downloaded, but the Android WebView cannot decode its media format. You can open it with another installed media app.');
  }, []);

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="start-0 top-0 h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 rounded-none border-0 bg-app-surface-sunken rtl:translate-x-0">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-app-border bg-app-surface px-4 pt-[env(safe-area-inset-top,0px)]">
        <div className="min-w-0 py-3">
          <DialogTitle className="truncate text-sm"><bdi>{file.name}</bdi></DialogTitle>
          <DialogDescription className="sr-only">{t('viewer.close_player')}</DialogDescription>
        </div>
        <button type="button" onClick={onClose} className="quiet-control flex min-h-11 min-w-11 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-hover" aria-label={i18n.t('viewer.close_player')}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <main className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        {loading ? (
          <div className="w-full max-w-sm text-center text-app-text" role="status">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-app-text-secondary" aria-hidden="true" />
            <p className="mt-4 text-sm font-medium">Opening the Android player…</p>
            <p className="mt-1 text-sm text-app-text-secondary">Streaming securely without leaving Telegram Drive.</p>
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-app-border">
              <div className="h-full bg-app-accent" style={{ width: `${Math.max(progress, 2)}%` }} />
            </div>
            <p className="mt-2 text-xs text-app-text-secondary">{progress > 0 ? `${progress}%` : 'Connecting to Telegram…'}</p>
          </div>
        ) : sourceUrl && !error && isVideo ? (
          <video
            ref={videoRef}
            src={sourceUrl}
            controls
            controlsList="nodownload"
            autoPlay
            playsInline
            className="max-h-full w-full object-contain"
            onError={handlePlaybackError}
          />
        ) : sourceUrl && !error && isAudio ? (
          <div className="w-full max-w-lg">
            <audio
              ref={audioRef}
              src={sourceUrl}
              controls
              autoPlay
              className="w-full"
              onError={handlePlaybackError}
            />
          </div>
        ) : (
          <div className="w-full max-w-md py-5 text-center text-app-text">
            <AlertTriangle className="mx-auto h-7 w-7 text-app-text-secondary" aria-hidden="true" />
            <h2 className="mt-3 text-sm font-semibold">Playback needs attention</h2>
            <p className="mt-2 text-sm leading-6 text-app-text-secondary">{error ?? 'This media type is not supported by the Android player.'}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={retry} className="quiet-control flex min-h-11 items-center gap-2 bg-app-accent px-4 text-sm font-medium text-app-accent-contrast">
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> {i18n.t("common.retry")}
              </button>
              {(isVideo || isAudio) && !localPath && (
                <button type="button" onClick={downloadAndPlay} className="quiet-control flex min-h-11 items-center gap-2 border border-app-border bg-app-surface px-4 text-sm font-medium text-app-text">
                  <Loader2 className="h-4 w-4" aria-hidden="true" /> Download fallback
                </button>
              )}
              {localPath && (
                <button type="button" onClick={() => void openExternally()} className="quiet-control flex min-h-11 items-center gap-2 border border-app-border bg-app-surface px-4 text-sm font-medium text-app-text">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open in another app
                </button>
              )}
            </div>
          </div>
        )}
      </main>
      </DialogContent>
    </Dialog>
  );
}
