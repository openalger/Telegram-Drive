import { useRef } from 'react';
import { Eye, HardDrive, Trash2, FolderOpen, Pencil, Play, FileText, Link, Copy, ArrowRightLeft, Star, Pin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TelegramFile, TelegramFolder } from '../../../types';
import { toast } from 'sonner';
import { sanitizeDisplayName } from '../../../utils/displayName';
import { sourceFolder } from '../../../services/fileIdentity';
import { describeFileActions, resolvePublicFolderUsername } from './fileActionDescriptors';
import { requestFileOrganization } from '../../../services/workspace';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '../../ui/DropdownMenu';

interface ContextMenuProps {
    x: number;
    y: number;
    file: TelegramFile;
    onClose: () => void;
    onDownload: () => void;
    onDelete: () => void;
    onPreview: () => void;
    onShare?: () => void;
    onRename?: () => void;
    onMove?: () => void;
    folders?: TelegramFolder[];
    activeFolderId?: number | null;
    onToggleFavorite?: () => void;
    onTogglePinned?: () => void;
}

export function ContextMenu({ x, y, file, onClose, onDownload, onDelete, onPreview, onShare, onRename, onMove, folders, activeFolderId, onToggleFavorite, onTogglePinned }: ContextMenuProps) {
    const { t, i18n } = useTranslation();
    const returnFocus = useRef(document.activeElement);
    const actions = describeFileActions(file);
    const fileFolderId = sourceFolder(file, activeFolderId ?? null);
    const username = actions.canShare ? resolvePublicFolderUsername(file, folders, fileFolderId) : null;
    const previewLabel = actions.isFolder ? t('files.open') : actions.previewAction === 'play' ? t('common.play') : actions.previewAction === 'view_pdf' ? t('files.view_pdf') : t('files.preview');
    const PreviewIcon = actions.isFolder ? FolderOpen : actions.previewAction === 'play' ? Play : actions.previewAction === 'view_pdf' ? FileText : Eye;

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(`https://t.me/${username}/${file.id}`);
            toast.success(t('notifications.telegram_link_copied'));
        } catch {
            toast.error(t('notifications.copy_link_failed'));
        }
        onClose();
    };

    return (
        <DropdownMenu open onOpenChange={open => { if (!open) onClose(); }} dir={i18n.dir()}>
            <DropdownMenuTrigger asChild>
                <span aria-hidden="true" className="pointer-events-none fixed h-px w-px" style={{ left: x, top: y }} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side="bottom"
                align="start"
                sideOffset={2}
                collisionPadding={8}
                className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-60 max-w-[calc(100vw-16px)] overflow-y-auto"
                onClick={event => event.stopPropagation()}
                onPointerDown={event => event.stopPropagation()}
                onKeyDown={event => event.stopPropagation()}
                onContextMenu={event => { event.preventDefault(); event.stopPropagation(); }}
                onCloseAutoFocus={event => {
                    event.preventDefault();
                    if (returnFocus.current instanceof HTMLElement && returnFocus.current.isConnected) returnFocus.current.focus();
                }}
            >
                <DropdownMenuLabel className="truncate text-xs font-medium text-app-text-secondary"><bdi dir="auto">{sanitizeDisplayName(file.name)}</bdi></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onPreview}><PreviewIcon className="h-4 w-4" aria-hidden="true" />{previewLabel}</DropdownMenuItem>
                <DropdownMenuItem onSelect={onDownload}><HardDrive className="h-4 w-4" aria-hidden="true" />{t('files.download')}</DropdownMenuItem>
                {!actions.isFolder && onToggleFavorite && <DropdownMenuItem onSelect={onToggleFavorite}><Star className={`h-4 w-4 ${file.is_favorite ? 'fill-current' : ''}`} aria-hidden="true" />{t(file.is_favorite ? 'navigation_copy.favorite_remove' : 'navigation_copy.favorite_add')}</DropdownMenuItem>}
                {!actions.isFolder && onTogglePinned && <DropdownMenuItem onSelect={onTogglePinned}><Pin className={`h-4 w-4 ${file.is_pinned ? 'fill-current' : ''}`} aria-hidden="true" />{t(file.is_pinned ? 'navigation_copy.unpin' : 'navigation_copy.pin')}</DropdownMenuItem>}
                {!actions.isFolder && <DropdownMenuItem onSelect={() => { requestFileOrganization(file, fileFolderId); onClose(); }}><FolderOpen className="h-4 w-4" aria-hidden="true" />{t('workspace.organize_file')}</DropdownMenuItem>}
                {actions.canShare && onShare && <DropdownMenuItem onSelect={onShare}><Link className="h-4 w-4" aria-hidden="true" />{t('files.share_link')}</DropdownMenuItem>}
                {actions.canShare && <DropdownMenuItem disabled={!username} title={!username ? t('navigation_copy.public_only') : undefined} onSelect={() => { void copyLink(); }}><Copy className="h-4 w-4" aria-hidden="true" />{t('files.copy_telegram_link')}</DropdownMenuItem>}
                {actions.canMove && onMove && <DropdownMenuItem onSelect={onMove}><ArrowRightLeft className="h-4 w-4" aria-hidden="true" />{t('files.move_to_folder')}</DropdownMenuItem>}
                {actions.canRename && <DropdownMenuItem disabled={!onRename} onSelect={onRename}><Pencil className="h-4 w-4" aria-hidden="true" />{t('files.rename')}</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onDelete} className="text-app-danger focus:bg-app-danger/10 focus:text-app-danger"><Trash2 className="h-4 w-4" aria-hidden="true" />{t('files.delete')}</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

