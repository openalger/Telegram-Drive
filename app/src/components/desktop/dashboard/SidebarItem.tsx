import { useState, type ElementType } from 'react';
import { MoreVertical, Globe, Pencil, Trash2, EyeOff, Eye, Link } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { sanitizeDisplayName } from '../../../utils/displayName';
import type { FolderGroup } from '../../../types';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
    DropdownMenuSeparator, DropdownMenuTrigger,
} from '../../ui/DropdownMenu';

interface SidebarItemProps {
    icon: ElementType;
    label: string;
    active: boolean;
    onClick: () => void;
    onDelete?: () => void;
    folderId: number | null;
    isPublic?: boolean;
    onRename?: () => void;
    onToggleVisibility?: () => void;
    onExportInvite?: () => void;
    collapsed?: boolean;
    groups?: FolderGroup[];
    groupColor?: string;
    onAssignFolderToGroup?: (folderId: number, groupId: number | null) => void;
}

/** Sortable folder and file drop target; IDs are part of the drive move contract. */
export function SidebarItem({
    icon: Icon, label, active = false, onClick, onDelete, folderId, isPublic, onRename,
    onToggleVisibility, onExportInvite, collapsed = false, groups = [], groupColor, onAssignFolderToGroup,
}: SidebarItemProps) {
    const { t } = useTranslation();
    const [menuOpen, setMenuOpen] = useState(false);
    const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver, active: dragActive } = useSortable({
        id: folderId !== null ? `folder-${folderId}` : 'saved-messages',
        data: { kind: 'sidebar-folder', folderId },
        disabled: folderId === null ? { draggable: true, droppable: false } : false,
    });
    const hasFolderActions = Boolean(onDelete && folderId !== null);
    const isFileDragOver = isOver && dragActive?.data.current?.kind === 'telegram-files';
    const dragCount = Array.isArray(dragActive?.data.current?.fileIds) ? dragActive.data.current.fileIds.length : 0;

    return <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <div ref={setNodeRef} style={folderId !== null ? {
            transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : undefined,
        } : undefined}
            {...attributes} {...listeners} aria-disabled={undefined}
            role={hasFolderActions && !collapsed ? 'group' : attributes.role}
            aria-label={label} aria-current={active ? 'page' : undefined}
            onKeyDown={event => {
                if (event.target !== event.currentTarget) return;
                if (!dragActive && (event.key === 'Enter' || (folderId === null && event.key === ' '))) {
                    event.preventDefault(); onClick();
                } else listeners?.onKeyDown?.(event);
            }}
            onClick={onClick} title={collapsed ? label : undefined}
            onContextMenu={event => {
                if (!hasFolderActions) return;
                event.preventDefault(); event.stopPropagation(); setMenuOpen(true);
            }}
            className={`quiet-control group relative flex h-8 w-full cursor-pointer select-none items-center rounded-[10px] text-[13px] ${collapsed ? 'justify-center' : 'gap-2.5 px-2.5'} ${isFileDragOver ? 'bg-app-selected text-app-accent ring-2 ring-app-accent' : active ? 'bg-app-selected font-semibold text-app-accent' : 'text-app-text-secondary hover:bg-app-hover hover:text-app-text'}`}>
            {groupColor ? <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: groupColor }} aria-hidden="true" /> : <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            {!collapsed && <span className="min-w-0 flex-1 truncate text-start"><bdi dir="auto">{label}</bdi></span>}
            {isFileDragOver && dragCount > 1 && <span className="rounded-full bg-app-accent px-1.5 text-[10px] font-semibold tabular-nums text-app-accent-contrast">{dragCount}</span>}
            {isPublic && !collapsed && <Globe className="h-3 w-3 shrink-0 text-app-text-tertiary" aria-label={t('files.make_private')} />}
            {hasFolderActions && <DropdownMenuTrigger asChild>
                <button type="button" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
                    onKeyDown={event => event.stopPropagation()} title={t('files.folder_settings')} aria-label={t('files.folder_settings')}
                    className={`quiet-control flex h-7 w-7 shrink-0 items-center justify-center text-app-text-secondary hover:bg-app-hover focus-visible:opacity-100 ${collapsed ? 'sr-only focus:not-sr-only focus:absolute focus:end-0 focus:bg-app-surface' : menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                    <MoreVertical className="h-3.5 w-3.5" />
                </button>
            </DropdownMenuTrigger>}
        </div>
        {hasFolderActions && <DropdownMenuContent side="right" align="start" className="w-60" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} onContextMenu={event => event.preventDefault()}>
            <DropdownMenuLabel className="truncate"><bdi dir="auto">{label}</bdi></DropdownMenuLabel>
            <DropdownMenuSeparator />
            {onRename && <DropdownMenuItem onSelect={onRename}><Pencil className="h-4 w-4" />{t('files.rename')}</DropdownMenuItem>}
            {onToggleVisibility && <DropdownMenuItem onSelect={onToggleVisibility}>{isPublic ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{t(isPublic ? 'files.make_private' : 'files.make_public')}</DropdownMenuItem>}
            {onExportInvite && <DropdownMenuItem onSelect={onExportInvite}><Link className="h-4 w-4" />{t('files.copy_link')}</DropdownMenuItem>}
            {onAssignFolderToGroup && folderId !== null && groups.length > 0 && <>
                <DropdownMenuSeparator /><DropdownMenuLabel>{t('files.move_to_group')}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => onAssignFolderToGroup(folderId, null)}>{t('common.unassigned')}</DropdownMenuItem>
                {groups.map(group => <DropdownMenuItem key={group.id} onSelect={() => onAssignFolderToGroup(folderId, group.id)}>
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: group.color_hex }} /><bdi className="truncate">{sanitizeDisplayName(group.name)}</bdi>
                </DropdownMenuItem>)}
            </>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onDelete} className="text-app-danger focus:bg-app-danger/10 focus:text-app-danger"><Trash2 className="h-4 w-4" />{t('files.delete')}</DropdownMenuItem>
        </DropdownMenuContent>}
    </DropdownMenu>;
}
