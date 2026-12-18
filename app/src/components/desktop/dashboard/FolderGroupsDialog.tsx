import { useState } from 'react';
import { Check, GripVertical, Plus, Settings2, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { sanitizeDisplayName } from '../../../utils/displayName';
import type { FolderGroup, TelegramFolder } from '../../../types';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../../ui/Dialog';

const PRESET_COLORS = ['#3B82F6', '#10B981', '#8B5CF6', '#EC4899', '#F59E0B', '#14B8A6', '#06B6D4', '#EF4444'];

function GroupRow({ group, active, onSelect, onEdit }: {
    group: FolderGroup; active: boolean; onSelect: () => void; onEdit: () => void;
}) {
    const { t } = useTranslation();
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: `group-tab-${group.id}`, data: { kind: 'sidebar-group', groupId: group.id },
    });
    return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : undefined }}
        className={`flex min-h-9 items-center gap-1 rounded-[10px] ${active ? 'bg-app-selected text-app-accent' : 'text-app-text-secondary'}`}>
        <button type="button" {...attributes} {...listeners} aria-label={`${t('navigation.manage_groups')} · ${sanitizeDisplayName(group.name)}`}
            className="quiet-control flex h-8 w-7 shrink-0 cursor-grab items-center justify-center hover:bg-app-hover">
            <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button type="button" onClick={onSelect} aria-pressed={active} className="quiet-control flex min-w-0 flex-1 items-center gap-2 self-stretch px-1 text-start text-sm">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: group.color_hex }} />
            <bdi dir="auto" className="truncate">{sanitizeDisplayName(group.name)}</bdi>
        </button>
        <IconButton size="xs" label={`${t('common.edit_group_name')} · ${sanitizeDisplayName(group.name)}`} onClick={onEdit}>
            <Settings2 className="h-3.5 w-3.5" />
        </IconButton>
    </div>;
}

interface FolderGroupsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    folders: TelegramFolder[];
    groups: FolderGroup[];
    activeGroupId: number | null | 'all';
    onSelectGroup: (id: number | null | 'all') => void;
    hideGroups: boolean;
    onToggleHideGroups: (hide: boolean) => void;
    onAssignFolderToGroup: (folderId: number, groupId: number | null) => Promise<void>;
    onCreateGroup: (name: string, colorHex: string) => Promise<void>;
    onUpdateGroup: (groupId: number, name: string, colorHex: string) => Promise<void>;
    onDeleteGroup: (groupId: number) => Promise<void>;
}

export function FolderGroupsDialog({
    open, onOpenChange, folders, groups, activeGroupId, onSelectGroup,
    hideGroups, onToggleHideGroups, onAssignFolderToGroup, onCreateGroup, onUpdateGroup, onDeleteGroup,
}: FolderGroupsDialogProps) {
    const { t } = useTranslation();
    const [showGroupEditor, setShowGroupEditor] = useState(false);
    const [editingGroup, setEditingGroup] = useState<FolderGroup | null>(null);
    const [groupName, setGroupName] = useState('');
    const [groupColor, setGroupColor] = useState(PRESET_COLORS[0]);
    const [groupBusy, setGroupBusy] = useState(false);
    const [groupError, setGroupError] = useState('');

    const openGroupEditor = (group: FolderGroup | null) => {
        setEditingGroup(group);
        setGroupName(group?.name || '');
        setGroupColor(group?.color_hex || PRESET_COLORS[0]);
        setGroupError('');
        setShowGroupEditor(true);
    };
    const saveGroup = async () => {
        if (!groupName.trim() || groupBusy) return;
        setGroupBusy(true);
        setGroupError('');
        try {
            if (editingGroup) await onUpdateGroup(editingGroup.id, groupName, groupColor);
            else await onCreateGroup(groupName, groupColor);
            setShowGroupEditor(false);
        } catch { setGroupError(t('navigation.group_save_failed')); }
        finally { setGroupBusy(false); }
    };
    const deleteGroup = async () => {
        if (!editingGroup || groupBusy) return;
        setGroupBusy(true);
        setGroupError('');
        try {
            await onDeleteGroup(editingGroup.id);
            if (activeGroupId === editingGroup.id) onSelectGroup('all');
            setShowGroupEditor(false);
        } catch { setGroupError(t('workspace.error_operation')); }
        finally { setGroupBusy(false); }
    };
    const tabClass = (active: boolean) => `quiet-control flex h-8 w-full cursor-pointer items-center rounded-[10px] px-2.5 text-[13px] font-medium ${active ? 'bg-app-selected text-app-accent font-semibold' : 'text-app-text-secondary hover:bg-app-hover hover:text-app-text'}`;

    return (
        <Dialog open={open} onOpenChange={next => { if (!groupBusy) { onOpenChange(next); if (!next) setShowGroupEditor(false); } }}>
            <DialogContent className="max-w-2xl" onClick={event => event.stopPropagation()}>
                <DialogHeader><DialogTitle>{t('navigation.manage_groups')}</DialogTitle><DialogDescription>{t('files.move_to_group')}</DialogDescription></DialogHeader>
                <div className="grid min-h-0 gap-6 p-6 sm:grid-cols-[220px_minmax(0,1fr)]">
                    <div className="min-w-0 space-y-1">
                        <button type="button" aria-pressed={activeGroupId === 'all'} onClick={() => onSelectGroup('all')} className={tabClass(activeGroupId === 'all')}>{t('common.all')}</button>
                        <button type="button" aria-pressed={activeGroupId === null} onClick={() => onSelectGroup(null)} className={tabClass(activeGroupId === null)}>{t('common.unassigned')}</button>
                        <SortableContext items={groups.map(group => `group-tab-${group.id}`)} strategy={verticalListSortingStrategy}>
                            {groups.map(group => <GroupRow key={group.id} group={group} active={activeGroupId === group.id} onSelect={() => onSelectGroup(group.id)} onEdit={() => openGroupEditor(group)} />)}
                        </SortableContext>
                        <Button variant="ghost" className="mt-2 w-full justify-start" onClick={() => openGroupEditor(null)} leadingIcon={<Plus className="h-4 w-4" />}>{t('common.create_group')}</Button>
                        <label className="flex items-center gap-2 pt-3 text-xs text-app-text-secondary"><input type="checkbox" checked={!hideGroups} onChange={event => onToggleHideGroups(!event.target.checked)} />{t('common.show_groups')}</label>
                    </div>
                    <div className="min-w-0">
                        {showGroupEditor ? <form className="space-y-4" onSubmit={event => { event.preventDefault(); void saveGroup(); }}>
                            <label className="block space-y-2 text-sm font-medium text-app-text">
                                <span>{t(editingGroup ? 'common.edit_group_name' : 'common.new_group_name')}</span>
                                <input autoFocus type="text" value={sanitizeDisplayName(groupName)} onChange={event => setGroupName(event.target.value)} placeholder={t('common.enter_group_name')} className="quiet-control h-9 w-full border border-app-border bg-app-surface px-3 text-sm" disabled={groupBusy} />
                            </label>
                            <fieldset><legend className="mb-2 text-xs font-medium text-app-text-secondary">{t('common.theme_color')}</legend><div className="flex flex-wrap gap-2">
                                {PRESET_COLORS.map(color => <button key={color} type="button" aria-label={t('navigation.group_color', { color })} aria-pressed={groupColor === color} disabled={groupBusy} onClick={() => setGroupColor(color)} className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${groupColor === color ? 'border-app-text' : 'border-transparent'}`} style={{ backgroundColor: color }}>{groupColor === color && <Check className="h-3.5 w-3.5 text-white" />}</button>)}
                            </div></fieldset>
                            <div className="flex flex-wrap items-center justify-end gap-2">
                                {editingGroup && <IconButton label={t('common.delete_group')} tone="danger" onClick={() => void deleteGroup()} disabled={groupBusy} className="me-auto"><Trash2 className="h-4 w-4" /></IconButton>}
                                <Button variant="ghost" disabled={groupBusy} onClick={() => setShowGroupEditor(false)}>{t('common.cancel')}</Button>
                                <Button type="submit" variant="primary" disabled={!groupName.trim() || groupBusy}>{t(groupBusy ? 'common.loading' : 'common.save')}</Button>
                            </div>
                        </form> : <div className="space-y-2">
                            <h3 className="text-sm font-medium text-app-text">{t('common.folders')}</h3>
                            <div className="max-h-80 space-y-3 overflow-y-auto pe-1">
                                {folders.map(folder => <label key={folder.id} className="block space-y-1 text-xs text-app-text-secondary"><bdi className="block truncate">{sanitizeDisplayName(folder.name)}</bdi>
                                    <select aria-label={`${t('files.move_to_group')} · ${sanitizeDisplayName(folder.name)}`} value={folder.group_id ?? ''} onChange={event => { setGroupError(''); void onAssignFolderToGroup(folder.id, event.target.value === '' ? null : Number(event.target.value)).catch(() => setGroupError(t('workspace.error_operation'))); }} className="quiet-control h-9 w-full border border-app-border bg-app-surface px-2 text-sm text-app-text">
                                        <option value="">{t('common.unassigned')}</option>{groups.map(group => <option key={group.id} value={group.id}>{sanitizeDisplayName(group.name)}</option>)}
                                    </select>
                                </label>)}
                            </div>
                        </div>}
                        {groupError && <p role="alert" className="mt-3 text-xs text-app-danger">{groupError}</p>}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
