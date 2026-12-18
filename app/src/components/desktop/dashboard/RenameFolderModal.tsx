import { sanitizeDisplayName } from '../../../utils/displayName';
import { useState, useRef, useId } from 'react';
import { Pencil, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogTitle } from '../../ui/Dialog';

interface RenameFolderModalProps {
    folderId: number;
    currentName: string;
    onRename: (folderId: number, oldName: string, newName: string) => Promise<void>;
    onClose: () => void;
}

export function RenameFolderModal({ folderId, currentName, onRename, onClose }: RenameFolderModalProps) {
    const [name, setName] = useState(currentName);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const { t } = useTranslation();


    const handleSubmit = async () => {
        if (isSubmitting) return;
        const trimmed = name.trim();
        if (!trimmed || trimmed === currentName) {
            onClose();
            return;
        }
        setIsSubmitting(true);
        try {
            await onRename(folderId, currentName, trimmed);
            onClose();
        } catch {
            // error handled by parent
            setIsSubmitting(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
        }
    };

    return (
        <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent asChild showCloseButton={false} onOpenAutoFocus={event => { event.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }}>
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="quiet-raised ui-enter w-[min(400px,calc(100vw-2rem))] overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-app-border-subtle bg-app-sidebar px-5 py-3.5">
                    <DialogTitle id={titleId} className="flex items-center gap-2 text-base font-semibold text-app-text">
                        <Pencil className="h-4 w-4 text-app-text-secondary" />
                        {t('files.rename_folder')}
                    </DialogTitle>
                    <button
                        type="button"
                        aria-label={t('common.close')}
                        onClick={onClose}
                        className="quiet-control flex h-8 w-8 cursor-pointer items-center justify-center text-app-text-secondary hover:text-app-text"
                        disabled={isSubmitting}
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="space-y-3 p-5">
                    <div className="text-metadata leading-relaxed text-app-text-secondary">
                        {t('files.enter_new_name', { name: currentName })}
                    </div>
                    <input
                        ref={inputRef}
                        type="text"
                        aria-label={t('files.folder_name')}
                        dir="auto" value={sanitizeDisplayName(name)}
                        onChange={e => setName(e.target.value)}
                        onKeyDown={handleKeyDown}
                        maxLength={100}
                        className="quiet-control h-10 w-full border border-app-border bg-app-surface-sunken px-3 text-ui text-app-text outline-none placeholder:text-app-text-tertiary focus:border-app-accent"
                        placeholder={t('files.folder_name')}
                        disabled={isSubmitting}
                    />
                </div>

                <div className="flex justify-end gap-2.5 border-t border-app-border-subtle bg-app-sidebar/60 px-5 py-3.5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="quiet-control h-9 cursor-pointer border border-app-border bg-app-surface px-3.5 text-ui font-medium text-app-text-secondary hover:text-app-text"
                        disabled={isSubmitting}
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isSubmitting || !name.trim() || name.trim() === currentName}
                        className="quiet-control h-9 cursor-pointer bg-app-accent px-4 text-ui font-semibold text-app-accent-contrast hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        {isSubmitting ? t('files.renaming') : t('files.rename')}
                    </button>
                </div>
            </div>
            </DialogContent>
        </Dialog>
    );
}
