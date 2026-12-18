import { useRef, useState } from 'react';
import {
    ArrowDown, ArrowUp, ArrowUpDown, Download, FolderInput, FolderPlus, Filter, Globe,
    HardDrive, HelpCircle, LayoutGrid, List, Moon, MoreHorizontal, PanelRight,
    Settings, Share2, Keyboard, Search, Sun, Trash2, UploadCloud, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { sanitizeDisplayName } from '../../../utils/displayName';
import { useTheme } from '../../../context/ThemeContext';
import { useSettings } from '../../../context/SettingsContext';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { SearchField } from '../../ui/SearchField';
import { Select } from '../../ui/FormControls';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
    DropdownMenuSeparator, DropdownMenuTrigger,
} from '../../ui/DropdownMenu';
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/Popover';
import type { SortDirection, SortField } from './FileExplorer';
import { DEFAULT_SEARCH_FILTERS, type FileSearchFilters } from '../../../services/fileSearch';
import { stopControlShortcuts, useTopBarController } from './useTopBarController';

const toolbarIcon = 'h-4 w-4 shrink-0';
const filterField = 'search-filter-field text-xs font-medium text-app-text-secondary';

interface TopBarProps {
    currentFolderName: string;
    fileCount?: number;
    selectedIds: number[];
    onShowMoveModal: () => void;
    onBulkDownload: () => void;
    onBulkDelete: () => void;
    onBulkShare: () => void;
    onDownloadFolder: () => void;
    onClearSelection: () => void;
    onUploadClick: () => void;
    onFolderUpload?: () => void;
    onOpenCommand?: () => void;
    inspectorOpen?: boolean;
    onToggleInspector?: () => void;
    viewMode: 'grid' | 'list';
    setViewMode: (mode: 'grid' | 'list') => void;
    cardScale: number;
    onCardScaleChange: (scale: number) => void;
    sortField: SortField;
    sortDirection: SortDirection;
    onSortChange: (field: SortField) => void;
    searchTerm: string;
    onSearchChange: (term: string) => void;
    onSettingsClick: () => void;
    onRemoteUploadClick: () => void;
    onNewFolderClick: () => void;
    onShowShortcuts: () => void;
    onShowHelp: () => void;
    searchFilters: FileSearchFilters;
    onSearchFiltersChange: (filters: FileSearchFilters) => void;
}

export function TopBar({
    currentFolderName: rawFolderName, fileCount, selectedIds, onShowMoveModal,
    onBulkDownload, onBulkDelete, onBulkShare, onDownloadFolder, onClearSelection,
    onUploadClick, onFolderUpload, onOpenCommand, inspectorOpen = false, onToggleInspector,
    viewMode, setViewMode, cardScale, onCardScaleChange, sortField, sortDirection,
    onSortChange, searchTerm, onSearchChange, onSettingsClick, onRemoteUploadClick,
    onNewFolderClick, onShowShortcuts, onShowHelp, searchFilters, onSearchFiltersChange,
}: TopBarProps) {
    const { theme, toggleTheme } = useTheme();
    const { t } = useTranslation();
    const { settings } = useSettings();
    const { proxyStatus } = useTopBarController(settings.proxyEnabled, settings.proxyLiveStateEnabled);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [sortOpen, setSortOpen] = useState(false);
    const [moreOpen, setMoreOpen] = useState(false);
    const searchScopeRef = useRef<HTMLSelectElement>(null);
    const hasSearchFilters = Object.entries(searchFilters).some(([key, value]) => value !== DEFAULT_SEARCH_FILTERS[key as keyof FileSearchFilters]);
    const hasSelection = selectedIds.length > 0;
    const currentFolderName = sanitizeDisplayName(rawFolderName);
    const searchScopeLabel = searchFilters.scope === 'all' ? t('workspace.all_folders') : currentFolderName;
    const searchLabel = `${t('common.search_placeholder')} · ${searchScopeLabel}`;
    const openFilters = (open: boolean) => { setFiltersOpen(open); if (open) { setSortOpen(false); setMoreOpen(false); } };
    const openSort = (open: boolean) => { setSortOpen(open); if (open) { setFiltersOpen(false); setMoreOpen(false); } };
    const openMore = (open: boolean) => { setMoreOpen(open); if (open) { setFiltersOpen(false); setSortOpen(false); } };

    return <section aria-label={t('common.files')} className="shrink-0 border-b border-app-border-subtle px-4 md:px-5" onKeyDown={stopControlShortcuts}>
        <header className="flex h-14 min-w-0 items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-app-accent-soft text-app-accent ring-1 ring-inset ring-app-border-subtle" aria-hidden="true">
                    <HardDrive className="h-4 w-4" />
                </span>
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h1 className="truncate text-[18px] font-semibold leading-6 tracking-[-0.024em] text-app-text" title={currentFolderName}><bdi dir="auto">{currentFolderName}</bdi></h1>
                    <p className="inline-flex min-w-0 items-center gap-1 rounded-full bg-app-surface-sunken px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-app-text-secondary">
                        <span className="sr-only">{t('common.files')} / </span>
                        <span className="truncate">{fileCount === undefined ? t(`common.${sortField}`) : t('workspace.result_count', { count: fileCount })}</span>
                    </p>
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <Button size="md" onClick={onNewFolderClick} leadingIcon={<FolderPlus className={toolbarIcon} />} className="rounded-full">{t('common.create_folder')}</Button>
                <Button size="md" variant="primary" onClick={onUploadClick} leadingIcon={<UploadCloud className={toolbarIcon} />} className="toolbar-upload-action rounded-full px-4">{t('common.upload')}</Button>
            </div>
        </header>
        <div data-file-toolbar role="toolbar" aria-label={hasSelection ? t('workspace.selected_count', { count: selectedIds.length }) : t('common.files')} className={`flex h-12 min-w-0 items-center gap-2 border-t border-app-border-subtle ${hasSelection ? '-mx-4 bg-app-selected/65 px-4 md:-mx-5 md:px-5' : ''}`}>
            {hasSelection ? <>
                <IconButton size="md" label={t('files.clear_selection')} onClick={onClearSelection} className="rounded-full"><X className={toolbarIcon} /></IconButton>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-app-accent" title={t('workspace.selected_count', { count: selectedIds.length })}>{t('workspace.selected_count', { count: selectedIds.length })}</span>
                <Button size="md" onClick={onBulkDownload} leadingIcon={<Download className={toolbarIcon} />} className="rounded-full">{t('files.download')}</Button>
                <Button size="md" onClick={onShowMoveModal} leadingIcon={<FolderInput className={toolbarIcon} />} className="rounded-full">{t('files.move_to')}</Button>
                <Button size="md" onClick={onBulkShare} leadingIcon={<Share2 className={toolbarIcon} />} className="rounded-full">{t('files.share')}</Button>
                <Button size="md" variant="danger" onClick={onBulkDelete} leadingIcon={<Trash2 className={toolbarIcon} />} className="rounded-full">{t('files.delete')}</Button>
            </> : <>
                <SearchField data-file-search aria-label={searchLabel} containerClassName="min-w-0 flex-1 max-w-md h-8" placeholder={searchLabel} value={searchTerm} onChange={event => onSearchChange(event.target.value)} />
                <Popover open={filtersOpen} onOpenChange={openFilters}>
                    <PopoverTrigger asChild><IconButton data-file-filter-trigger size="md" label={t('common.search_filters')} data-active={hasSearchFilters} className={`search-filter-trigger rounded-lg ${hasSearchFilters ? 'bg-app-selected text-app-accent' : ''}`}><Filter className={toolbarIcon} /></IconButton></PopoverTrigger>
                    <PopoverContent id="search-filter-panel" role="dialog" aria-label={t('common.search_filters')} align="end" sideOffset={8} collisionPadding={16} className="search-filter-panel w-[360px] max-w-[calc(100vw-32px)] p-0" onOpenAutoFocus={event => { event.preventDefault(); searchScopeRef.current?.focus(); }} onKeyDown={stopControlShortcuts}>
                        <div className="flex items-center justify-between border-b border-app-border-subtle px-4 py-2.5">
                            <h2 className="text-sm font-semibold text-app-text">{t('common.search_filters')}</h2>
                            <IconButton size="xs" label={t('common.close')} onClick={() => setFiltersOpen(false)}><X className={toolbarIcon} /></IconButton>
                        </div>
                        <div className="grid gap-3 p-4">
                            <label className={filterField}>{t('ui_copy.search_scope')}
                                <Select ref={searchScopeRef} value={searchFilters.scope} onChange={event => onSearchFiltersChange({ ...searchFilters, scope: event.target.value as FileSearchFilters['scope'] })} className="search-filter-select">
                                    <option value="folder">{t('ui_copy.current_scope')}</option><option value="all">{t('ui_copy.global_scope')}</option>
                                </Select>
                            </label>
                            <label className={filterField}>{t('workspace.file_type')}
                                <Select value={searchFilters.type} onChange={event => onSearchFiltersChange({ ...searchFilters, type: event.target.value as FileSearchFilters['type'] })} className="search-filter-select">
                                    <option value="all">{t('workspace.types.all')}</option><option value="image">{t('workspace.types.image')}</option><option value="video">{t('workspace.types.video')}</option><option value="audio">{t('workspace.types.audio')}</option><option value="document">{t('workspace.types.document')}</option><option value="archive">{t('workspace.types.archive')}</option><option value="other">{t('workspace.types.other')}</option>
                                </Select>
                            </label>
                            <label className={filterField}>{t('common.size')}
                                <Select value={searchFilters.size} onChange={event => onSearchFiltersChange({ ...searchFilters, size: event.target.value as FileSearchFilters['size'] })} className="search-filter-select">
                                    <option value="any">{t('workspace.sizes.any')}</option><option value="small">{t('workspace.sizes.small')}</option><option value="medium">{t('workspace.sizes.medium')}</option><option value="large">{t('workspace.sizes.large')}</option>
                                </Select>
                            </label>
                            <label className={filterField}>{t('common.date')}
                                <Select value={searchFilters.date} onChange={event => onSearchFiltersChange({ ...searchFilters, date: event.target.value as FileSearchFilters['date'] })} className="search-filter-select">
                                    <option value="any">{t('workspace.dates.any')}</option><option value="7d">{t('workspace.dates.7d')}</option><option value="30d">{t('workspace.dates.30d')}</option><option value="1y">{t('workspace.dates.1y')}</option>
                                </Select>
                            </label>
                            <label className={filterField}>{t('workspace.protection')}
                                <Select value={searchFilters.protection ?? 'any'} onChange={event => onSearchFiltersChange({ ...searchFilters, protection: event.target.value as FileSearchFilters['protection'] })} className="search-filter-select">
                                    <option value="any">{t('common.all')}</option><option value="plain">{t('workspace.protection_plain')}</option><option value="protected">{t('settings.protected')}</option><option value="locked">{t('workspace.protection_locked')}</option><option value="unlocked">{t('workspace.protection_unlocked')}</option>
                                </Select>
                            </label>
                        </div>
                        <div className="border-t border-app-border-subtle p-3"><Button className="w-full" onClick={() => onSearchFiltersChange(DEFAULT_SEARCH_FILTERS)}>{t('ui_copy.reset_filters')}</Button></div>
                    </PopoverContent>
                </Popover>
                <div className="mac-mini-segment ms-auto shrink-0 gap-0.5" role="group" aria-label={`${t('files.switch_list')} / ${t('files.switch_grid')}`}>
                    <IconButton size="xs" label={t('files.switch_list')} aria-pressed={viewMode === 'list'} className={viewMode === 'list' ? 'bg-app-surface text-app-text shadow-xs' : ''} onClick={() => setViewMode('list')}><List className={toolbarIcon} /></IconButton>
                    <IconButton size="xs" label={t('files.switch_grid')} aria-pressed={viewMode === 'grid'} className={viewMode === 'grid' ? 'bg-app-surface text-app-text shadow-xs' : ''} onClick={() => setViewMode('grid')}><LayoutGrid className={toolbarIcon} /></IconButton>
                </div>
                <DropdownMenu modal={false} open={sortOpen} onOpenChange={openSort}>
                    <DropdownMenuTrigger asChild><IconButton size="lg" label={t('ui_copy.sort_files')} className={sortOpen ? 'bg-app-selected text-app-accent' : ''}><ArrowUpDown className={toolbarIcon} /></IconButton></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64" onKeyDown={stopControlShortcuts}>
                        <DropdownMenuLabel>{t('ui_copy.sort_files')}</DropdownMenuLabel>
                        {(['name', 'size', 'date'] as const).map(field => <DropdownMenuItem key={field} onSelect={() => onSortChange(field)} data-active={sortField === field} className={sortField === field ? 'text-app-accent' : ''}>
                            <span className="flex-1">{t(`common.${field}`)}</span>{sortField === field && (sortDirection === 'asc' ? <ArrowUp className={toolbarIcon} aria-hidden="true" /> : <ArrowDown className={toolbarIcon} aria-hidden="true" />)}
                        </DropdownMenuItem>)}
                    </DropdownMenuContent>
                </DropdownMenu>
                {viewMode === 'grid' && <Popover>
                    <PopoverTrigger asChild><IconButton size="lg" label={t('ui_copy.thumbnail_size')}><ZoomIn className={toolbarIcon} /></IconButton></PopoverTrigger>
                    <PopoverContent align="end" className="w-72" role="dialog" aria-label={t('ui_copy.thumbnail_size')} onKeyDown={stopControlShortcuts}>
                        <h2 className="mb-3 text-sm font-medium">{t('ui_copy.thumbnail_size')}</h2>
                        <div className="flex items-center gap-2">
                            <IconButton size="xs" label={t('common.zoom_out')} onClick={() => onCardScaleChange(Math.max(0.5, cardScale - 0.25))} disabled={cardScale <= 0.5}><ZoomOut className={toolbarIcon} /></IconButton>
                            <input type="range" min="0.5" max="2" step="0.25" value={cardScale} onChange={event => onCardScaleChange(Number(event.target.value))} className="min-w-0 flex-1 accent-app-accent" aria-label={t('ui_copy.thumbnail_size')} />
                            <IconButton size="xs" label={t('common.zoom_in')} onClick={() => onCardScaleChange(Math.min(2, cardScale + 0.25))} disabled={cardScale >= 2}><ZoomIn className={toolbarIcon} /></IconButton>
                            <span className="text-xs tabular-nums text-app-text-secondary">{Math.round(cardScale * 100)}%</span>
                        </div>
                    </PopoverContent>
                </Popover>}
            </>}
            {onToggleInspector && <IconButton size="lg" label={t('activity.details')} aria-pressed={inspectorOpen} onClick={onToggleInspector} className={inspectorOpen ? 'bg-app-selected text-app-accent' : ''}><PanelRight className={toolbarIcon} /></IconButton>}
            <DropdownMenu modal={false} open={moreOpen} onOpenChange={openMore}>
                <DropdownMenuTrigger asChild><IconButton size="lg" label={t('common.preferences')}><MoreHorizontal className={toolbarIcon} /></IconButton></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64" onKeyDown={stopControlShortcuts}>
                    {onFolderUpload && <DropdownMenuItem onSelect={onFolderUpload}><UploadCloud className={toolbarIcon} />{t('common.upload_folder')}</DropdownMenuItem>}
                    <DropdownMenuItem onSelect={onDownloadFolder}><HardDrive className={toolbarIcon} />{t('files.download_folder')}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={onRemoteUploadClick}><Globe className={toolbarIcon} />{t('files.remote_upload')}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {onOpenCommand && <DropdownMenuItem onSelect={onOpenCommand}><Search className={toolbarIcon} />{t('navigation.command_palette')}</DropdownMenuItem>}
                    <DropdownMenuItem onSelect={toggleTheme}>{theme === 'dark' ? <Sun className={toolbarIcon} /> : <Moon className={toolbarIcon} />}{t(theme === 'dark' ? 'common.light_mode' : 'common.dark_mode')}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={onShowShortcuts}><Keyboard className={toolbarIcon} />{t('ui_copy.keyboard_shortcuts')}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={onShowHelp}><HelpCircle className={toolbarIcon} />{t('ui_copy.help_faq')}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={onSettingsClick}><Settings className={toolbarIcon} />{t('common.preferences')}</DropdownMenuItem>
                    {settings.proxyEnabled && settings.proxyLiveStateEnabled && <><DropdownMenuSeparator /><DropdownMenuLabel className="flex items-center gap-2 text-xs text-app-text-secondary">
                        <span className={`h-1.5 w-1.5 rounded-full ${!proxyStatus ? 'bg-app-warning' : proxyStatus.reachable ? 'bg-app-success' : 'bg-app-danger'}`} />
                        {t('common.proxy')} · {t(!proxyStatus ? 'settings.checking' : proxyStatus.reachable ? 'settings.proxy_status_connected' : 'settings.proxy_status_unreachable')}
                        {proxyStatus?.reachable && <span className="ms-auto tabular-nums">{proxyStatus.latency_ms}ms</span>}
                    </DropdownMenuLabel></>}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    </section>;
}
