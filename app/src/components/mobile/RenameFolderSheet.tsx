import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '../ui/Sheet';
import { useTranslation } from 'react-i18next';

interface RenameFolderSheetProps {
    folderId: number;
    currentName: string;
    onRename: (folderId: number, oldName: string, newName: string) => Promise<void>;
    onClose: () => void;
}

export function RenameFolderSheet({ folderId, currentName, onRename, onClose }: RenameFolderSheetProps) {
    const [name, setName] = useState(currentName);
    const [isSubmitting, setIsSubmitting] = useState(false);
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

    return (
        <Sheet open onOpenChange={open => { if (!open) onClose(); }}>
            <SheetContent side="bottom">
                <SheetHeader>
                    <SheetTitle>{t('files.rename_folder')}</SheetTitle>
                    <SheetDescription className="break-words">{t('files.enter_new_name', { name: currentName })}</SheetDescription>
                </SheetHeader>
                <form onSubmit={event => { event.preventDefault(); void handleSubmit(); }} className="space-y-4 p-5">
                <label htmlFor="rename-folder-name" className="block text-sm font-medium text-app-text">{t('files.folder_name')}</label>
                <input
                    id="rename-folder-name"
                    autoFocus
                    onFocus={event => event.currentTarget.select()}
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    maxLength={100}
                    className="min-h-11 w-full rounded-control border border-app-border bg-app-surface px-3 text-base text-app-text placeholder:text-app-text-tertiary focus-visible:outline-2 focus-visible:outline-app-accent"
                    placeholder={t('files.folder_name')}
                    disabled={isSubmitting}
                />

                {/* Buttons */}
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="quiet-control min-h-11 flex-1 border border-app-border py-3 text-sm font-medium text-app-text-secondary hover:bg-app-hover"
                        disabled={isSubmitting}
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting || !name.trim() || name.trim() === currentName}
                        className="quiet-control min-h-11 flex-1 bg-app-accent py-3 text-sm font-semibold text-app-accent-contrast hover:bg-app-accent-hover disabled:opacity-40"
                    >
                        {isSubmitting ? (
                            <span className="flex items-center justify-center gap-2">
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                {t('files.renaming')}
                            </span>
                        ) : (
                            t('files.rename')
                        )}
                    </button>
                </div>
                </form>
            </SheetContent>
        </Sheet>
    );
}
