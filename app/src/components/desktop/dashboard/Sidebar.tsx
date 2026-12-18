import { lazy, Suspense, useEffect, useState } from 'react';
import {
    CalendarClock, Clock3, Copy, Database,
    FileWarning, Folder, HardDrive, LogOut,
    MoreHorizontal, Pin, Plus, RefreshCw, Settings2, Star,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { sanitizeDisplayName } from '../../../utils/displayName';
import type { TelegramFolder, BandwidthStats, FolderGroup, SmartView } from '../../../types';
import { useSettings } from '../../../context/SettingsContext';
import { IconButton } from '../../ui/IconButton';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '../../ui/DropdownMenu';
import { SidebarItem } from './SidebarItem';
import { SyncStatusBadge } from '../sync/SyncStatusBadge';

const AccountTrigger = lazy(() => import('./AccountTrigger').then(module => ({ default: module.AccountTrigger })));
const ExistingChannelHelp = lazy(() => import('./ExistingChannelHelp'));
const CreateFolderDialog = lazy(() => import('./CreateFolderDialog').then(module => ({ default: module.CreateFolderDialog })));
const FolderGroupsDialog = lazy(() => import('./FolderGroupsDialog').then(module => ({ default: module.FolderGroupsDialog })));
type ApplicationPage = 'files' | 'library' | 'transfers' | 'settings';

interface SidebarProps {
    activePage: ApplicationPage;
    onPageChange: (page: ApplicationPage) => void;
    ownerId: string | null;
    folders: TelegramFolder[];
    groups: FolderGroup[];
    activeFolderId: number | null;
    setActiveFolderId: (id: number | null) => void;
    onDelete: (id: number, name: string) => void;
    onRename: (id: number, name: string) => void;
    onToggleVisibility: (id: number, name: string, isPublic: boolean) => void;
    onExportInvite: (id: number, name: string) => void;
    onCreate: (name: string) => Promise<void>;
    isSyncing: boolean;
    isConnected: boolean;
    onSync: () => void;
    onLogout: () => void;
    bandwidth: BandwidthStats | null;
    onAssignFolderToGroup: (folderId: number, groupId: number | null) => Promise<void>;
    onCreateGroup: (name: string, colorHex: string) => Promise<void>;
    onUpdateGroup: (groupId: number, name: string, colorHex: string) => Promise<void>;
    onDeleteGroup: (groupId: number) => Promise<void>;
    createFolderRequest?: number;
    activeSmartView?: SmartView | null;
    onSmartViewChange?: (view: SmartView | null) => void;
}

export function Sidebar({
    activePage, onPageChange,
    folders, groups = [], activeFolderId, setActiveFolderId, onDelete, onRename, onToggleVisibility, onExportInvite, onCreate,
    isSyncing, isConnected, onSync, onLogout, ownerId, onAssignFolderToGroup,
    onCreateGroup, onUpdateGroup, onDeleteGroup, createFolderRequest = 0, activeSmartView = null, onSmartViewChange,
}: SidebarProps) {
    const { t } = useTranslation();
    const { settings, updateSetting, hasStoredSettings } = useSettings();
    const collapsed = settings.sidebarCollapsed;
    const [showNewFolder, setShowNewFolder] = useState(false);
    const [showGroups, setShowGroups] = useState(false);
    const [activeGroupId, setActiveGroupId] = useState<number | null | 'all'>('all');

    useEffect(() => { if (createFolderRequest > 0) setShowNewFolder(true); }, [createFolderRequest]);
    const filteredFolders = settings.hideGroups || activeGroupId === 'all' ? folders : folders.filter(folder =>
        activeGroupId === null ? folder.group_id == null : folder.group_id === activeGroupId);
    const openFolder = (id: number | null) => {
        onPageChange('files');
        onSmartViewChange?.(null);
        setActiveFolderId(id);
    };
    const openView = (view: SmartView) => { onPageChange('files'); onSmartViewChange?.(view); };
    const navClass = (active: boolean) => `quiet-control flex h-8 w-full cursor-pointer items-center rounded-[10px] ${collapsed ? 'justify-center' : 'gap-2.5 px-2.5'} text-[13px] font-medium ${active ? 'bg-app-selected text-app-accent font-semibold' : 'text-app-text-secondary hover:bg-app-hover hover:text-app-text'}`;
    const connectionLabel = t(isConnected ? 'common.connected_telegram' : 'common.disconnected_telegram');
    const groupColorById = new Map(groups.map(group => [group.id, group.color_hex]));

    return <aside className="mac-sidebar-island flex min-h-0 shrink-0 flex-col transition-[width] duration-150" style={{ width: collapsed ? 64 : 236 }} onClick={event => event.stopPropagation()}>
        <div className={`shrink-0 ${collapsed ? 'px-2 pt-2.5 pb-1.5' : 'px-2.5 pt-2.5 pb-1.5'}`}>
            <div className={`mac-account-card ${collapsed ? 'flex flex-col items-center gap-1.5 p-1.5' : 'space-y-1 p-2'}`}>
                <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-1'}`}>
                    <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-app-accent-soft ring-1 ring-inset ring-app-border-subtle">
                        <img src="/logo.svg" className="h-4 w-4 shrink-0" alt="" />
                        <span className={`absolute -bottom-0.5 -end-0.5 h-2 w-2 rounded-full ring-2 ring-app-surface ${isConnected ? 'bg-app-success' : 'bg-app-danger'}`} title={connectionLabel} />
                    </div>
                    {!collapsed && <div className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold tracking-tight text-app-text">{t('common.app_title')}</span>
                        <span className="block truncate text-[11px] text-app-text-tertiary">{connectionLabel}</span>
                    </div>}
                </div>
                {ownerId && <Suspense fallback={null}><AccountTrigger key={ownerId} ownerId={ownerId} collapsed={collapsed} onLogout={onLogout} /></Suspense>}
            </div>
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 pb-3 pt-2">
            {onSmartViewChange && <div className="mb-3 space-y-1.5">
                <div className={collapsed ? 'space-y-1' : 'grid grid-cols-3 gap-1.5'}>
                    {([['recents', Clock3, t('common.recents')], ['favorites', Star, t('common.favorites')], ['pinned', Pin, t('common.pinned')]] as const).map(([view, Icon, label]) => {
                        const active = activePage === 'files' && activeSmartView === view;
                        return collapsed ? (
                            <button key={view} type="button" className={navClass(active)} onClick={() => openView(view)} aria-label={label} title={label} aria-current={active ? 'page' : undefined}>
                                <Icon className="h-4 w-4 shrink-0" />
                            </button>
                        ) : (
                            <button key={view} type="button" className="mac-quick-chip flex cursor-pointer flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium text-app-text-secondary hover:text-app-text" onClick={() => openView(view)} aria-label={label} aria-current={active ? 'page' : undefined}>
                                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="max-w-full truncate">{label}</span>
                            </button>
                        );
                    })}
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild><button type="button" className={navClass(false)} aria-label={t('navigation.more_views')} title={collapsed ? t('navigation.more_views') : undefined}>
                        <MoreHorizontal className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">{t('navigation.more_views')}</span>}
                    </button></DropdownMenuTrigger>
                    <DropdownMenuContent side="right" align="start">
                        {([['offline', Database, t('common.offline_files')], ['large', FileWarning, t('common.large_files')], ['old', CalendarClock, t('common.old_files')], ['duplicates', Copy, t('common.duplicates')]] as const).map(([view, Icon, label]) =>
                            <DropdownMenuItem key={view} onSelect={() => openView(view)}><Icon className="h-4 w-4" />{label}</DropdownMenuItem>)}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>}
            <nav aria-label={t('common.folders')} className="space-y-0.5">
                <div className={`mb-1 flex items-center ${collapsed ? 'flex-col gap-1' : 'justify-between gap-1 px-2 pt-1'}`}>
                    {!collapsed && <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-app-text-tertiary">{t('common.folders')}</h2>}
                    <div className="flex items-center gap-0.5">
                        <IconButton size="xs" label={t('navigation.manage_groups')} onClick={() => setShowGroups(true)}><Settings2 className="h-3.5 w-3.5" /></IconButton>
                        {!collapsed && <IconButton size="xs" label={t('common.create_folder')} onClick={() => setShowNewFolder(true)}><Plus className="h-3.5 w-3.5" /></IconButton>}
                    </div>
                </div>
                {!settings.hideGroups && activeGroupId !== 'all' && !collapsed && <button type="button" onClick={() => setShowGroups(true)} className="quiet-control mb-1 w-full truncate rounded-lg bg-app-hover px-2.5 py-1 text-start text-[11px] font-medium text-app-text-secondary">
                    {t('common.groups')} · <bdi>{activeGroupId === null ? t('common.unassigned') : sanitizeDisplayName(groups.find(group => group.id === activeGroupId)?.name || '')}</bdi>
                </button>}
                <SidebarItem icon={HardDrive} label={t('common.saved_messages')} active={activePage === 'files' && activeFolderId === null && !activeSmartView} onClick={() => openFolder(null)} folderId={null} collapsed={collapsed} />
                <SortableContext items={filteredFolders.map(folder => `folder-${folder.id}`)} strategy={verticalListSortingStrategy}>
                    {filteredFolders.map(folder => <SidebarItem key={folder.id} icon={Folder} label={sanitizeDisplayName(folder.name)}
                        active={activePage === 'files' && activeFolderId === folder.id && !activeSmartView} onClick={() => openFolder(folder.id)}
                        onDelete={() => onDelete(folder.id, folder.name)} onRename={() => onRename(folder.id, folder.name)}
                        onToggleVisibility={() => onToggleVisibility(folder.id, folder.name, !!(folder.is_public || folder.username))}
                        onExportInvite={() => onExportInvite(folder.id, folder.name)} folderId={folder.id} isPublic={!!(folder.is_public || folder.username)}
                        collapsed={collapsed} groups={groups} groupColor={folder.group_id != null ? groupColorById.get(folder.group_id) : undefined} onAssignFolderToGroup={onAssignFolderToGroup} />)}
                </SortableContext>
            </nav>
            {hasStoredSettings && settings.showExistingFolderTip && !collapsed && <div className="mt-3"><Suspense fallback={null}><ExistingChannelHelp /></Suspense></div>}
        </div>
        <div className="shrink-0 space-y-1.5 border-t border-app-border-subtle px-2.5 py-2.5">
            <SyncStatusBadge collapsed={collapsed} />
            <div className={`flex items-center ${collapsed ? 'flex-col gap-1.5' : 'justify-between gap-1.5'}`}>
                <button type="button" onClick={onLogout} title={t('common.logout')} aria-label={t('common.logout')} className="quiet-control sidebar-logout-action flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-app-text-secondary hover:text-app-text">
                    <LogOut className="h-3.5 w-3.5 shrink-0" />{!collapsed && <span className="truncate">{t('common.logout')}</span>}
                </button>
                <IconButton size="xs" label={t(isSyncing ? 'common.syncing' : 'common.sync')} disabled={isSyncing} onClick={onSync} className="sidebar-sync-action rounded-lg"><RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} /></IconButton>
            </div>
        </div>
        {showNewFolder && <Suspense fallback={null}><CreateFolderDialog onClose={() => setShowNewFolder(false)} onCreate={onCreate} /></Suspense>}
        {showGroups && <Suspense fallback={null}><FolderGroupsDialog
            open={showGroups}
            onOpenChange={setShowGroups}
            folders={folders}
            groups={groups}
            activeGroupId={activeGroupId}
            onSelectGroup={setActiveGroupId}
            hideGroups={settings.hideGroups}
            onToggleHideGroups={hide => updateSetting('hideGroups', hide)}
            onAssignFolderToGroup={onAssignFolderToGroup}
            onCreateGroup={onCreateGroup}
            onUpdateGroup={onUpdateGroup}
            onDeleteGroup={onDeleteGroup}
        /></Suspense>}
    </aside>;
}
