import { sanitizeDisplayName } from '../../../utils/displayName';
import React, { useRef, useState } from 'react';
import { X, Globe, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TelegramFolder } from '../../../types';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '../../ui/Dialog';

interface RemoteUploadModalProps {
    isOpen: boolean;
    onClose: () => void;
    folders: TelegramFolder[];
    onUpload: (url: string, folderId: number | null) => void;
}

export function RemoteUploadModal({ isOpen, onClose, folders, onUpload }: RemoteUploadModalProps) {
    const [url, setUrl] = useState('');
    const [folderId, setFolderId] = useState<number | null>(null);
    const { t } = useTranslation();
    const panelRef = useRef<HTMLFormElement>(null);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!url.trim()) {
            toast.error(t('files.please_enter_url'));
            return;
        }
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            toast.error(t('files.url_must_start'));
            return;
        }
        onUpload(url.trim(), folderId);
        setUrl('');
        setFolderId(null);
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent asChild showCloseButton={false}>
            <form
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="remote-upload-title"
                tabIndex={-1}
                onSubmit={handleSubmit}
                className="quiet-raised flex w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-app-border-subtle p-4">
                    <DialogTitle id="remote-upload-title" className="flex items-center gap-2 text-base font-semibold text-app-text">
                        <Globe className="h-4 w-4 text-app-text-secondary" />
                        {t('files.remote_upload_url')}
                    </DialogTitle>
                    <button type="button" onClick={onClose} aria-label={t('common.close')} className="text-telegram-subtext hover:text-telegram-text transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-4 space-y-4">
                    <div className="space-y-1">
                        <label className="text-xs text-telegram-subtext font-medium">{t('files.remote_file_url')}</label>
                        <input
                            type="text"
                            inputMode="url"
                            aria-label={t('files.remote_file_url')}
                            placeholder="https://example.com/file.zip"
                            value={url}
                            onChange={e => setUrl(e.target.value)}
                            className="quiet-control w-full border border-app-border bg-app-surface-sunken/50 px-3 py-2 text-sm text-app-text outline-none placeholder:text-app-text-tertiary focus:border-app-accent/60"
                            autoFocus
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs text-telegram-subtext font-medium">{t('files.destination_folder')}</label>
                        <div className="relative">
                            <select
                                aria-label={t('files.destination_folder')}
                                value={folderId === null ? '' : folderId}
                                onChange={e => setFolderId(e.target.value === '' ? null : Number(e.target.value))}
                                className="appearance-none w-full bg-telegram-bg border border-telegram-border rounded-md pl-3 pr-8 py-1.5 text-sm text-telegram-text focus:outline-none focus:border-telegram-primary/50 transition cursor-pointer"
                            >
                                <option value="">{t('common.saved_messages')}</option>
                                {folders.map(folder => (
                                    <option key={folder.id} value={folder.id}>
                                        {sanitizeDisplayName(folder.name)}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-telegram-subtext absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-2.5 border-t border-app-border-subtle bg-app-sidebar/60 px-5 py-3.5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="quiet-control h-9 cursor-pointer border border-app-border bg-app-surface px-3.5 text-ui font-medium text-app-text-secondary hover:text-app-text"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="submit"
                        className="quiet-control h-9 cursor-pointer bg-app-accent px-4 text-ui font-semibold text-app-accent-contrast hover:bg-app-accent-hover"
                    >
                        {t('files.start_upload')}
                    </button>
                </div>
            </form>
            </DialogContent>
        </Dialog>
    );
}
