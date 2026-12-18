import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  ArrowDownUp, Files, HelpCircle, Library, Minus, Moon, PanelLeft, Search,
  Settings, Square, Copy, Sun, X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../context/ThemeContext';
import { usePlatform, type DesktopOs } from '../../../hooks/usePlatform';
import type { WorkspacePage } from './WorkspaceCommand';

interface WindowTitlebarProps {
  mode?: 'workspace' | 'auth';
  activePage?: WorkspacePage;
  onPageChange?: (page: WorkspacePage) => void;
  transferActiveCount?: number;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onOpenCommand?: () => void;
  onOpenHelp?: () => void;
  titleHint?: string;
}

function windowCommand<T = void>(command: string): Promise<T | undefined> {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return Promise.resolve(undefined);
  return invoke<T>(`plugin:window|${command}`, { label: 'main' }).catch(() => undefined);
}

export function WindowTitlebar({
  mode = 'workspace',
  activePage = 'files',
  onPageChange,
  transferActiveCount = 0,
  sidebarCollapsed = false,
  onToggleSidebar,
  onOpenCommand,
  onOpenHelp,
  titleHint,
}: WindowTitlebarProps) {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { os: detectedOs, isTauriDesktop } = usePlatform();
  const [isMaximized, setIsMaximized] = useState(false);

  const previewOs = typeof document !== 'undefined'
    ? (document.documentElement.dataset.osChrome as DesktopOs | undefined)
    : undefined;
  const os: DesktopOs = previewOs || detectedOs;
  const showMacInset = os === 'macos' && (isTauriDesktop || previewOs === 'macos');
  const showWindowsControls = os === 'windows' && (isTauriDesktop || previewOs === 'windows');
  const showLinuxControls = os === 'linux' && (isTauriDesktop || previewOs === 'linux');

  useEffect(() => {
    if (!isTauriDesktop || os === 'macos') return;
    let active = true;
    let unlisten: (() => void) | undefined;
    const refresh = () => void windowCommand<boolean>('is_maximized').then(value => {
      if (active && typeof value === 'boolean') setIsMaximized(value);
    });
    refresh();
    void listen('tauri://resize', refresh).then(fn => {
      if (active) unlisten = fn;
      else fn();
    }).catch(() => undefined);
    return () => {
      active = false;
      unlisten?.();
    };
  }, [isTauriDesktop, os]);

  const handleDragMouseDown = useCallback((event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || !isTauriDesktop) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, [role="button"], [data-no-drag="true"]')) return;
    if (event.detail === 2) {
      void windowCommand('toggle_maximize');
      return;
    }
    void windowCommand('start_dragging');
  }, [isTauriDesktop]);

  const handleMinimize = () => void windowCommand('minimize');
  const handleToggleMaximize = () => void windowCommand('toggle_maximize').then(() =>
    windowCommand<boolean>('is_maximized').then(value => { if (typeof value === 'boolean') setIsMaximized(value); }),
  );
  const handleClose = () => void windowCommand('close');

  const navItems = [
    ['files', Files, t('common.files')],
    ['library', Library, t('navigation.library')],
    ['transfers', ArrowDownUp, t('common.transfers')],
    ['settings', Settings, t('common.settings')],
  ] as const;

  return (
    <header
      data-testid="window-titlebar"
      data-os-chrome={os}
      data-tauri-drag-region
      onMouseDown={handleDragMouseDown}
      className={`mac-titlebar relative z-20 flex h-[52px] shrink-0 select-none items-center justify-between gap-3 ${showWindowsControls ? 'ps-3 pe-0' : 'px-3'}`}
    >
      {/* Left: OS Traffic-light safe zone + Sidebar toggle + Floating Segmented App Navigation */}
      <div className="flex min-w-0 shrink-0 items-center gap-2" data-tauri-drag-region>
        {showMacInset && (
          <div
            aria-hidden="true"
            data-tauri-drag-region
            className="flex h-full w-[72px] shrink-0 items-center gap-2 ps-1.5"
          >
            {!isTauriDesktop && (
              <>
                <span className="h-3 w-3 rounded-full bg-[#ff5f57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
                <span className="h-3 w-3 rounded-full bg-[#febc2e] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
                <span className="h-3 w-3 rounded-full bg-[#28c840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18)]" />
              </>
            )}
          </div>
        )}

        {mode === 'workspace' && onToggleSidebar && (
          <button
            type="button"
            data-no-drag="true"
            onClick={onToggleSidebar}
            aria-label={t(sidebarCollapsed ? 'common.expand_sidebar' : 'common.collapse_sidebar')}
            title={t(sidebarCollapsed ? 'common.expand_sidebar' : 'common.collapse_sidebar')}
            className="mac-chrome-btn flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-app-text-secondary hover:text-app-text"
          >
            <PanelLeft className="h-[15px] w-[15px]" aria-hidden="true" />
          </button>
        )}

        {mode === 'workspace' && onPageChange ? (
          <nav
            aria-label={t('navigation.application')}
            data-no-drag="true"
            className="mac-nav-segment inline-flex shrink-0 items-center gap-0.5 rounded-full p-[3px]"
          >
            {navItems.map(([page, Icon, label]) => {
              const active = activePage === page;
              return (
                <button
                  key={page}
                  type="button"
                  data-app-page={page}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onPageChange(page)}
                  className={`mac-nav-pill relative inline-flex h-[28px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-medium transition-all ${
                    active
                      ? 'mac-nav-pill-active text-app-text font-semibold'
                      : 'text-app-text-secondary hover:text-app-text'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-app-accent' : ''}`} aria-hidden="true" />
                  <span>{label}</span>
                  {page === 'transfers' && transferActiveCount > 0 && (
                    <span className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-app-accent px-1.5 text-[10px] font-semibold tabular-nums text-app-accent-contrast">
                      {transferActiveCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="flex items-center gap-2 ps-1" data-tauri-drag-region>
            <img src="/logo.svg" className="h-5 w-5 shrink-0" alt="" />
            <span className="text-[13px] font-semibold tracking-tight text-app-text">{t('common.app_title')}</span>
          </div>
        )}
      </div>

      {/* Center: Floating Spotlight Command Capsule */}
      {mode === 'workspace' && onOpenCommand ? (
        <button
          type="button"
          data-no-drag="true"
          onClick={onOpenCommand}
          aria-label={t('navigation.command_palette')}
          title={t('navigation.command_palette')}
          className="mac-omnibar mx-auto flex h-[34px] min-w-[160px] max-w-[380px] flex-1 cursor-pointer items-center gap-2 rounded-full px-3.5 text-start text-[12.5px] text-app-text-secondary hover:text-app-text"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-app-text-tertiary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">
            {titleHint ? `${t('navigation.command_palette')} · ${titleHint}` : t('navigation.command_palette')}
          </span>
          <kbd className="hidden shrink-0 rounded-md border border-app-border-subtle bg-app-hover px-1.5 py-0.5 font-mono text-[10px] text-app-text-tertiary sm:inline-block">
            {os === 'macos' ? '⌘K' : 'Ctrl K'}
          </kbd>
        </button>
      ) : (
        <div className="flex-1" data-tauri-drag-region />
      )}

      {/* Right: Subtle Utility Controls + OS-Specific Window Controls (Windows / Linux) */}
      <div className="flex shrink-0 items-center gap-1.5" data-no-drag="true">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t(theme === 'dark' ? 'common.switch_light' : 'common.switch_dark')}
          title={t(theme === 'dark' ? 'common.switch_light' : 'common.switch_dark')}
          className="mac-chrome-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-app-text-secondary hover:text-app-text"
        >
          {theme === 'dark' ? <Sun className="h-[15px] w-[15px]" aria-hidden="true" /> : <Moon className="h-[15px] w-[15px]" aria-hidden="true" />}
        </button>

        {mode === 'workspace' && onOpenHelp && (
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label={t('ui_copy.help_faq')}
            title={t('ui_copy.help_faq')}
            className="mac-chrome-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-app-text-secondary hover:text-app-text"
          >
            <HelpCircle className="h-[15px] w-[15px]" aria-hidden="true" />
          </button>
        )}

        {showWindowsControls && (
          <div className="ms-1 flex h-[52px] items-center" role="group" aria-label="Window controls">
            <button
              type="button"
              onClick={handleMinimize}
              aria-label="Minimize window"
              className="flex h-full w-[46px] cursor-pointer items-center justify-center text-app-text-secondary transition-colors hover:bg-app-hover hover:text-app-text"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleToggleMaximize}
              aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
              className="flex h-full w-[46px] cursor-pointer items-center justify-center text-app-text-secondary transition-colors hover:bg-app-hover hover:text-app-text"
            >
              {isMaximized ? <Copy className="h-3 w-3" aria-hidden="true" /> : <Square className="h-3 w-3" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close window"
              className="flex h-full w-[46px] cursor-pointer items-center justify-center text-app-text-secondary transition-colors hover:bg-[#e81123] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {showLinuxControls && (
          <div className="ms-1.5 flex items-center gap-1.5 border-s border-app-border-subtle ps-2" role="group" aria-label="Window controls">
            <button
              type="button"
              onClick={handleMinimize}
              aria-label="Minimize window"
              className="mac-chrome-btn flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full text-app-text-secondary hover:text-app-text"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleToggleMaximize}
              aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
              className="mac-chrome-btn flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full text-app-text-secondary hover:text-app-text"
            >
              {isMaximized ? <Copy className="h-2.5 w-2.5" aria-hidden="true" /> : <Square className="h-2.5 w-2.5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close window"
              className="mac-chrome-btn flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full text-app-text-secondary hover:bg-app-danger/15 hover:text-app-danger"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
