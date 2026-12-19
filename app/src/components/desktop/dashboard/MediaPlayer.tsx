import { useModalFocus } from '../../../hooks/useModalFocus';
import { sanitizeDisplayName } from '../../../utils/displayName';
import {useTranslation} from 'react-i18next';
import { lazy, Suspense, type RefObject, useEffect, useState, useRef, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { TelegramFile } from '../../../types';
import { isVideoFile, isAudioFile } from '../../../utils';
import { shouldHandleMediaShortcut } from '../../../services/mediaKeyboard';
import { type DesktopPlayback, useDesktopPlayback } from '../../../hooks/useDesktopPlayback';
import { PlaybackControls } from '../playback/PlaybackControls';
import i18n from '../../../i18n';

const AdaptiveMediaPlayer = lazy(() => import('./AdaptiveMediaPlayer').then(module => ({
    default: module.AdaptiveMediaPlayer,
})));

interface StreamInfo {
    token: string;
    base_url: string;
    operation_token?: string | null;
}

interface MediaPlayerProps {
    file: TelegramFile;
    onClose: () => void;
    onNext?: () => void;
    onPrev?: () => void;
    currentIndex?: number;
    totalItems?: number;
    activeFolderId: number | null;
    ownerId?: string;
    restart?: boolean;
    onPlayFile?: (file: TelegramFile) => void;
    /** Path returned by the account-scoped offline file service. */
    localPath?: string;
}

function isMp4Video(name: string): boolean {
    return name.toLowerCase().endsWith('.mp4');
}

export function MediaPlayer(props: MediaPlayerProps) {
    const { file, activeFolderId, ownerId, restart, onPlayFile, localPath } = props;
    useTranslation();
    const [streamInfo, setStreamInfo] = useState<StreamInfo | null>(null);
    const [streamFailed, setStreamFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const sourceFolder = file.folder_id === undefined ? activeFolderId : file.folder_id;
    const playback = useDesktopPlayback(file, sourceFolder, ownerId, restart, onPlayFile);

    const toggleFullscreen = useCallback(async () => {
        try {
            const win = getCurrentWindow();
            const fs = await win.isFullscreen();
            await win.setFullscreen(!fs);
            setIsFullscreen(!fs);
        } catch {
            // Not running in Tauri — fall back to webview fullscreen
            const el = containerRef.current;
            if (!el) return;
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
            } else {
                el.requestFullscreen().catch(() => {});
            }
        }
    }, []);

    // Sync isFullscreen when OS changes fullscreen (e.g. Escape / green button)
    useEffect(() => {
        let mounted = true;
        let unlistenFn: (() => void) | undefined;
        const attach = async () => {
            const dispose = await getCurrentWindow().onResized(async () => {
                if (!mounted) return;
                try {
                    const fs = await getCurrentWindow().isFullscreen();
                    if (mounted) setIsFullscreen(fs);
                } catch {}
            });
            if (mounted) unlistenFn = dispose;
            else dispose();
        };
        void attach().catch(() => {});
        return () => {
            mounted = false;
            unlistenFn?.();
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        setStreamInfo(null);
        setStreamFailed(false);
        if (localPath) return;
        // Skip a mount that was already revoked or replaced in this commit.
        queueMicrotask(async () => {
            if (cancelled) return;
            try {
                const info = await invoke<StreamInfo>('cmd_get_stream_info');
                if (cancelled) return;
                if (info?.base_url && info.token) setStreamInfo(info);
                else setStreamFailed(true);
            } catch {
                if (!cancelled) setStreamFailed(true);
            }
        });
        return () => { cancelled = true; };
    }, [localPath, attempt, file.id, sourceFolder, ownerId]);

    const folderIdParam = sourceFolder !== null ? sourceFolder.toString() : 'home';
    const streamCredential = streamInfo?.operation_token
        ? `&credential=${encodeURIComponent(streamInfo.operation_token)}`
        : '';
    const streamUrl = localPath ? convertFileSrc(localPath) : streamInfo
        ? `${streamInfo.base_url}/stream/${folderIdParam}/${file.id}?token=${encodeURIComponent(streamInfo.token)}${streamCredential}`
        : null;

    // Only remote MP4s need the adaptive player and MP4 parser. While they
    // load, keep navigation available without starting a second stream.
    // TDMP1 range reads are verified by the stream server. Single-document
    // transcode and remux endpoints deliberately refuse manifest IDs.
    const adaptiveUrl = !file.is_multipart && !localPath && isMp4Video(file.name) ? streamUrl : null;
    const nativePlayer = (
        <NativeMediaPlayer
            {...props}
            streamUrl={adaptiveUrl ? null : streamUrl}
            streamFailed={streamFailed}
            retry={() => setAttempt(previous => previous + 1)}
            playback={playback}
            containerRef={containerRef}
            isFullscreen={isFullscreen}
            toggleFullscreen={toggleFullscreen}
        />
    );
    if (!adaptiveUrl) return nativePlayer;
    return (
        <Suspense fallback={nativePlayer}>
            <AdaptiveMediaPlayer
                file={file}
                streamUrl={adaptiveUrl}
                activeFolderId={sourceFolder}
                onClose={props.onClose}
                onNext={props.onNext}
                onPrev={props.onPrev}
                currentIndex={props.currentIndex}
                totalItems={props.totalItems}
                playback={playback}
            />
        </Suspense>
    );
}

interface NativeMediaPlayerProps extends MediaPlayerProps {
    streamUrl: string | null;
    streamFailed: boolean;
    retry: () => void;
    playback: DesktopPlayback;
    containerRef: RefObject<HTMLDivElement | null>;
    isFullscreen: boolean;
    toggleFullscreen: () => Promise<void>;
}

function NativeMediaPlayer({
    file, onClose, onNext, onPrev, currentIndex, totalItems, localPath,
    streamUrl, streamFailed, retry, playback, containerRef, isFullscreen, toggleFullscreen,
}: NativeMediaPlayerProps) {
    const closeRef = useRef<HTMLButtonElement>(null);
    useModalFocus(containerRef, () => isFullscreen || document.fullscreenElement ? toggleFullscreen() : onClose());
    const isVideo = isVideoFile(file.name);
    const isAudio = isAudioFile(file.name);

    // This listener unmounts when the adaptive player takes over.
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!shouldHandleMediaShortcut(e)) return;

            const key = e.key.toLowerCase();

            if (e.key === 'ArrowRight' || key === 'l') {
                e.preventDefault();
                onNext?.();
                return;
            }

            if (e.key === 'ArrowLeft' || key === 'j') {
                e.preventDefault();
                onPrev?.();
                return;
            }

            if (key === 'f') {
                e.preventDefault();
                toggleFullscreen();
            }

            if (key === 'm') {
                e.preventDefault();
                const media = containerRef.current?.querySelector('video, audio') as HTMLMediaElement | null;
                if (media) {
                    media.muted = !media.muted;
                }
            }

            if (e.key === ' ') {
                e.preventDefault();
                const media = containerRef.current?.querySelector('video, audio') as HTMLMediaElement | null;
                if (media) {
                    media.paused ? media.play().catch(() => {}) : media.pause();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [containerRef, onNext, onPrev, toggleFullscreen]);

    return (
        <div className="fixed inset-0 z-[200] flex flex-col bg-[#090a0f]" onClick={onClose}>
            <div ref={containerRef} role="dialog" aria-modal="true" aria-label={sanitizeDisplayName(file.name)} tabIndex={-1} className="relative flex h-full w-full flex-col overflow-hidden bg-[#090a0f]" onClick={e => e.stopPropagation()}>
                <header
                    data-tauri-drag-region={!isFullscreen ? 'true' : undefined}
                    className={`z-30 flex items-center gap-3 select-none ${
                        isFullscreen
                            ? 'absolute end-4 top-4 rounded-xl bg-black/60 p-1.5 backdrop-blur-md'
                            : `h-12 w-full shrink-0 border-b border-white/10 bg-[#11131a]/92 px-4 backdrop-blur-md ${document.documentElement.dataset.osChrome === 'macos' ? 'pl-[78px]' : ''}`
                    }`}
                >
                    {!isFullscreen && (
                        <div className="flex min-w-0 flex-1 items-center gap-2.5" data-tauri-drag-region="true">
                            <span className="min-w-0 truncate text-[13px] font-semibold text-white/95" data-tauri-drag-region="true">
                                <bdi dir="auto">{sanitizeDisplayName(file.name)}</bdi>
                            </span>
                            {typeof currentIndex === 'number' && typeof totalItems === 'number' && totalItems > 0 && (
                                <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-white/70">
                                    {currentIndex + 1} / {totalItems}
                                </span>
                            )}
                            <span className="hidden shrink-0 text-[11px] text-white/45 sm:inline">
                                {i18n.t(localPath ? 'playback.offline_source' : 'playback.remote_source')}
                            </span>
                        </div>
                    )}
                    <div className="flex shrink-0 items-center gap-1">
                        <button
                            onClick={toggleFullscreen}
                            className="viewer-control"
                            title={isFullscreen ? i18n.t('viewer.exit_fullscreen_shortcut') : i18n.t('viewer.fullscreen_shortcut')}
                            aria-label={isFullscreen ? i18n.t("workspace.exit_fullscreen") : i18n.t('viewer.enter_fullscreen')}
                        >
                            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                        </button>
                        <button
                            ref={closeRef}
                            data-modal-autofocus
                            onClick={onClose}
                            className="viewer-control"
                            title={i18n.t('viewer.close_shortcut')}
                            aria-label={i18n.t('viewer.close_player')}
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </header>

                <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#06070b]">
                    {onPrev && (
                        <button
                            onClick={onPrev}
                            className="viewer-navigation absolute start-3 top-1/2 z-20 -translate-y-1/2"
                            title={i18n.t('viewer.previous_shortcut')}
                            aria-label={i18n.t('viewer.previous_file')}
                        >
                            <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
                        </button>
                    )}

                    {onNext && (
                        <button
                            onClick={onNext}
                            className="viewer-navigation absolute end-3 top-1/2 z-20 -translate-y-1/2"
                            title={i18n.t('viewer.next_shortcut')}
                            aria-label={i18n.t('viewer.next_file')}
                        >
                            <ChevronRight className="h-5 w-5 rtl:rotate-180" />
                        </button>
                    )}

                    {streamFailed ? (
                        <div className="flex flex-col items-center gap-4 text-white">
                            <p role="alert">{i18n.t('viewer.stream_failed')}</p>
                            <button type="button" className="quiet-control" onClick={() => {
                                closeRef.current?.focus();
                                retry();
                            }}>{i18n.t('common.retry')}</button>
                        </div>
                    ) : !streamUrl ? (
                        <div className="flex flex-col items-center gap-4 text-white">
                            <div className="h-10 w-10 animate-spin rounded-full border-4 border-telegram-primary border-t-transparent" />
                            <p className="text-sm text-white/75">{i18n.t('viewer.preparing_stream')}</p>
                        </div>
                    ) : isVideo ? (
                        <video
                            ref={playback.attachMedia}
                            src={streamUrl}
                            controls
                            controlsList="nodownload"
                            autoPlay
                            className="h-full w-full object-contain"
                        />
                    ) : isAudio ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-6 bg-[#090a0f] p-8">
                            <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-white/8 ring-1 ring-white/10">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-14 w-14 text-telegram-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                            </div>
                            <audio ref={playback.attachMedia} src={streamUrl} controls autoPlay className="w-full max-w-md" />
                        </div>
                    ) : (
                        <div className="text-white">{i18n.t('viewer.unsupported_media')}</div>
                    )}
                </div>

                {!isFullscreen && (
                    <div className="shrink-0 border-t border-white/10 bg-[#11131a]/95 px-4 py-2.5 backdrop-blur-md">
                        <PlaybackControls playback={playback} />
                    </div>
                )}
            </div>
        </div>
    );
}
