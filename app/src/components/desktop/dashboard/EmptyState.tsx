import { FolderOpen, UploadCloud } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui';

interface EmptyStateProps {
    onUpload: () => void;
}

export function EmptyState({ onUpload }: EmptyStateProps) {
    const { t } = useTranslation();

    return (
        <div className="flex min-h-full flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mac-pref-card w-full max-w-sm px-8 py-9">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-app-accent-soft text-app-accent ring-1 ring-inset ring-app-border-subtle">
                    <FolderOpen className="h-7 w-7" strokeWidth={1.6} aria-hidden="true" />
                </div>

                <h3 className="mb-1.5 text-base font-semibold tracking-tight text-app-text">
                    {t('transfer_copy.folder_empty')}
                </h3>
                <p className="mx-auto mb-6 max-w-xs text-ui leading-relaxed text-app-text-secondary">
                    {t('first_file_guide.upload_description')}
                </p>

                <Button
                    variant="primary"
                    size="lg"
                    onClick={onUpload}
                    leadingIcon={<UploadCloud className="h-4 w-4" />}
                    className="toolbar-upload-action rounded-full px-5"
                >
                    {t('common.upload_file')}
                </Button>
            </div>
        </div>
    );
}
