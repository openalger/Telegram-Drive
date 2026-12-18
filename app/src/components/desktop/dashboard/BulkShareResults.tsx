import { sanitizeDisplayName } from '../../../utils/displayName';
import { Check, Copy, Link, Loader2, Share2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ShareLink } from '../../../services/shareLinks';
import type { TelegramFile } from '../../../types';
import { Dialog, DialogContent, DialogTitle } from '../../ui/Dialog';

interface BulkShareResultsProps {
    links: ShareLink[];
    loading: boolean;
    copied: Set<string>;
    onClose: () => void;
    onCopy: (link: string) => void;
    onShare: (file: TelegramFile, link: string) => void;
}

export function BulkShareResults({ links, loading, copied, onClose, onCopy, onShare }: BulkShareResultsProps) {
    const { t } = useTranslation();
    return (
        <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent asChild showCloseButton={false}>
            <div
                className="quiet-raised ui-enter flex max-h-[75vh] w-[min(500px,calc(100vw-2rem))] flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-app-border-subtle bg-app-sidebar px-5 py-3.5">
                    <DialogTitle className="flex items-center gap-2 text-base font-semibold text-app-text">
                        <Link className="h-4 w-4 text-app-text-secondary" />
                        {t('common.action_count', { action: t('files.share_link'), count: links.length })}
                    </DialogTitle>
                    <button type="button" onClick={onClose} aria-label={t('common.close')} className="quiet-control flex h-8 w-8 cursor-pointer items-center justify-center text-app-text-secondary hover:text-app-text">
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-16 space-y-3">
                        <Loader2 className="w-8 h-8 text-telegram-primary animate-spin" />
                        <p className="text-sm text-telegram-subtext">{t('navigation_copy.generating_links')}</p>
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto p-4 space-y-2 min-h-0">
                        {links.map(({ file, link }) => {
                            const isCopied = copied.has(link);
                            return (
                                <div
                                    key={file.id}
                                    className="p-3 rounded-lg bg-telegram-hover/30 border border-telegram-border/30 space-y-2"
                                >
                                    <p className="text-xs font-semibold text-telegram-text truncate"><bdi dir="auto">{sanitizeDisplayName(file.name)}</bdi></p>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            readOnly
                                            aria-label={t('common.action_name', { action: t('files.share_link'), name: sanitizeDisplayName(file.name) })}
                                            value={link}
                                            className="flex-1 bg-telegram-bg border border-telegram-border rounded-lg px-2.5 py-1.5 text-xs text-telegram-text focus:outline-none select-all truncate"
                                        />
                                        <button
                                            onClick={() => onCopy(link)}
                                            aria-label={t('common.action_name', { action: t('common.copy'), name: sanitizeDisplayName(file.name) })}
                                            className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-center transition-colors flex-shrink-0 ${
                                                isCopied
                                                    ? 'bg-emerald-500 border-emerald-500 text-white'
                                                    : 'bg-telegram-hover border-telegram-border text-telegram-text hover:bg-white/10'
                                            }`}
                                        >
                                            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                        </button>
                                        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                                            <button
                                                onClick={() => onShare(file, link)}
                                                aria-label={t('common.action_name', { action: t('files.share'), name: sanitizeDisplayName(file.name) })}
                                                className="px-2.5 py-1.5 rounded-lg bg-telegram-primary/20 hover:bg-telegram-primary/30 text-telegram-primary border border-telegram-primary/30 transition-colors flex items-center justify-center flex-shrink-0"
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
                    onClick={onClose}
                    className="w-full px-4 py-2.5 border-t border-telegram-border bg-telegram-hover/20 hover:bg-telegram-hover/40 text-telegram-text text-sm font-medium transition-colors"
                >
                    {t("settings.done")}
                </button>
            </div>
            </DialogContent>
        </Dialog>
    );
}
