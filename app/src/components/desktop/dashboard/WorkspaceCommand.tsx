import { useState } from 'react';
import { Files, Folder, HardDrive, HelpCircle, Search, Settings, Upload, FolderPlus, ArrowDownUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TelegramFolder } from '../../../types';
import { sanitizeDisplayName } from '../../../utils/displayName';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from '../../ui/Command';

export type WorkspacePage = 'files' | 'library' | 'transfers' | 'settings';
interface WorkspaceCommandProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: TelegramFolder[];
  onPage: (page: WorkspacePage) => void;
  onFolder: (id: number | null) => void;
  onUpload: () => void;
  onCreateFolder: () => void;
  onSearch: (query: string) => void;
  onHelp: () => void;
}
export function WorkspaceCommand({ open, onOpenChange, folders, onPage, onFolder, onUpload, onCreateFolder, onSearch, onHelp }: WorkspaceCommandProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const run = (action: () => void) => { onOpenChange(false); setQuery(''); action(); };
  return <CommandDialog open={open} onOpenChange={value => { onOpenChange(value); if (!value) setQuery(''); }} title={t('navigation.command_palette')}>
    <Command label={t('navigation.command_palette')}>
      <CommandInput value={query} onValueChange={setQuery} placeholder={t('navigation.command_palette')} />
      <CommandList>
        <CommandEmpty>{t('workspace.no_matches')}</CommandEmpty>
        <CommandGroup heading={t('navigation.application')}>
          {([['files', Files, t('common.files')], ['library', HardDrive, t('navigation.library')], ['transfers', ArrowDownUp, t('common.transfers')], ['settings', Settings, t('settings.title')]] as const).map(([page, Icon, label]) => <CommandItem key={page} value={`${page} ${label}`} onSelect={() => run(() => onPage(page))}><Icon />{label}</CommandItem>)}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading={t('common.actions')}>
          <CommandItem onSelect={() => run(onUpload)}><Upload />{t('common.upload')}</CommandItem>
          <CommandItem onSelect={() => run(onCreateFolder)}><FolderPlus />{t('common.create_folder')}</CommandItem>
          <CommandItem onSelect={() => run(onHelp)}><HelpCircle />{t('ui_copy.help_faq')}</CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading={t('common.folders')}>
          <CommandItem value={`saved ${t('common.saved_messages')}`} onSelect={() => run(() => onFolder(null))}><Folder />{t('common.saved_messages')}</CommandItem>
          {folders.map(folder => <CommandItem key={folder.id} value={`${folder.id} ${folder.name}`} onSelect={() => run(() => onFolder(folder.id))}><Folder /><bdi dir="auto">{sanitizeDisplayName(folder.name)}</bdi></CommandItem>)}
        </CommandGroup>
        {query.trim() && <CommandGroup><CommandItem value={`search ${query}`} onSelect={() => run(() => onSearch(query.trim()))}><Search /><span>{t('common.search_placeholder')} <bdi dir="auto">{query}</bdi></span><CommandShortcut>↵</CommandShortcut></CommandItem></CommandGroup>}
      </CommandList>
      <div className="flex items-center justify-end gap-2 border-t border-app-border-subtle px-4 py-2 text-xs text-app-text-tertiary"><kbd className="font-mono">Esc</kbd>{t('common.close')}</div>
    </Command>
  </CommandDialog>;
}
