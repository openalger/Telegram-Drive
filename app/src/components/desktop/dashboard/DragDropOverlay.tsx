import { UploadCloud } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function DragDropOverlay({ currentFolderName, fileCount }: { currentFolderName: string; fileCount: number }) {
    const { t } = useTranslation();

    return (
        <div
            data-ui-motion
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-app-overlay p-6"
        >
            <div
                data-ui-motion
                className="ui-enter quiet-raised flex w-full max-w-md flex-col items-center gap-4 border-2 border-dashed border-app-accent p-8 text-center"
            >
                <div className="flex h-14 w-14 items-center justify-center rounded-container border border-app-accent/30 bg-app-selected text-app-accent">
                    <UploadCloud className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                    <h3 className="text-lg font-semibold tracking-[-0.015em] text-app-text">
                        {t('files.drop_to_upload', { folder: currentFolderName })}
                    </h3>
                    <p className="mt-1.5 text-ui text-app-text-secondary">
                        {t('files.drop_hint', { count: fileCount })}
                    </p>
                </div>
            </div>
        </div>
    );
}
