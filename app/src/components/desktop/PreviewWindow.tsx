import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useTranslation } from 'react-i18next';
import type { TelegramFile } from '../../types';
import { isArchiveFile, isMediaFile, isPdfFile } from '../../utils';
import { sanitizeDisplayName } from '../../utils/displayName';
import { usePlatform } from '../../hooks/usePlatform';

const MediaPlayer = lazy(() => import('./dashboard/MediaPlayer').then(m => ({ default: m.MediaPlayer })));
const PreviewModal = lazy(() => import('./dashboard/PreviewModal').then(m => ({ default: m.PreviewModal })));
const PdfViewer = lazy(() => import('./dashboard/PdfViewer').then(m => ({ default: m.PdfViewer })));
const ArchiveViewerModal = lazy(() => import('./dashboard/ArchiveViewerModal').then(m => ({ default: m.ArchiveViewerModal })));

export interface PreviewWindowPayload {
    file: TelegramFile;
    contextFiles: TelegramFile[];
    currentIndex: number;
    activeFolderId: number | null;
    ownerId?: string;
    localPath?: string;
    restart?: boolean;
}

export function PreviewWindow() {
    const { t } = useTranslation();
    const { os } = usePlatform();
    const [payload, setPayload] = useState<PreviewWindowPayload | null>(null);

    useEffect(() => {
        document.documentElement.dataset.osChrome = os === 'macos' ? 'macos' : os === 'linux' ? 'linux' : 'windows';
    }, [os]);

    const applyRawPayload = useCallback((raw: string | null) => {
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw) as PreviewWindowPayload;
            if (parsed?.file) {
                setPayload(parsed);
                document.title = sanitizeDisplayName(parsed.file.name);
            }
        } catch {
            // Ignore malformed payload
        }
    }, []);

    useEffect(() => {
        let active = true;
        void invoke<string | null>('cmd_get_preview_payload')
            .then(raw => { if (active) applyRawPayload(raw); })
            .catch(() => {});
        const unlistenPromise = listen<string>('preview-window:update', event => {
            if (active) applyRawPayload(event.payload);
        });
        return () => {
            active = false;
            void unlistenPromise.then(fn => fn()).catch(() => {});
        };
    }, [applyRawPayload]);

    const handleClose = useCallback(() => {
        void getCurrentWindow().close().catch(() => window.close());
    }, []);

    const navigate = useCallback((delta: number) => {
        setPayload(prev => {
            if (!prev || prev.contextFiles.length <= 1) return prev;
            const nextIndex = (prev.currentIndex + delta + prev.contextFiles.length) % prev.contextFiles.length;
            const nextFile = prev.contextFiles[nextIndex];
            if (!nextFile) return prev;
            const title = sanitizeDisplayName(nextFile.name);
            document.title = title;
            void getCurrentWindow().setTitle(title).catch(() => {});
            return {
                ...prev,
                file: nextFile,
                currentIndex: nextIndex,
                localPath: undefined,
                restart: false,
            };
        });
    }, []);

    if (!payload) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-[#090a0f] text-white/70">
                <div className="flex flex-col items-center gap-3">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    <p className="text-xs">{t('viewer.loading_preview')}</p>
                </div>
            </div>
        );
    }

    const { file, contextFiles, currentIndex, activeFolderId, ownerId, localPath, restart } = payload;
    const hasNav = contextFiles.length > 1;
    const nextFile = hasNav ? contextFiles[(currentIndex + 1) % contextFiles.length] : undefined;

    return (
        <Suspense fallback={<div className="h-screen w-screen bg-[#090a0f]" />}>
            {isArchiveFile(file.name) ? (
                <ArchiveViewerModal
                    file={file}
                    activeFolderId={file.folder_id === undefined ? activeFolderId : file.folder_id}
                    folders={[]}
                    onClose={handleClose}
                />
            ) : isMediaFile(file.name) ? (
                <MediaPlayer
                    file={file}
                    activeFolderId={activeFolderId}
                    ownerId={ownerId}
                    localPath={localPath}
                    restart={restart}
                    currentIndex={currentIndex}
                    totalItems={contextFiles.length}
                    onClose={handleClose}
                    onNext={hasNav ? () => navigate(1) : undefined}
                    onPrev={hasNav ? () => navigate(-1) : undefined}
                    onPlayFile={next => setPayload(prev => prev ? { ...prev, file: next, localPath: undefined, restart: false } : prev)}
                />
            ) : isPdfFile(file.name) ? (
                <PdfViewer
                    file={file}
                    activeFolderId={file.folder_id === undefined ? activeFolderId : file.folder_id}
                    localPath={localPath}
                    onClose={handleClose}
                />
            ) : (
                <PreviewModal
                    file={file}
                    activeFolderId={file.folder_id === undefined ? activeFolderId : file.folder_id}
                    localPath={localPath}
                    currentIndex={currentIndex}
                    totalItems={contextFiles.length}
                    nextFile={nextFile}
                    onClose={handleClose}
                    onNext={hasNav ? () => navigate(1) : undefined}
                    onPrev={hasNav ? () => navigate(-1) : undefined}
                />
            )}
        </Suspense>
    );
}
