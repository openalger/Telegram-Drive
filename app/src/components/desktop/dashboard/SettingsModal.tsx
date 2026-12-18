import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { RotateCcw, Globe, Key, Check, Shield, Gauge, Link, Info, Palette, Search, Bug, FolderSync } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'sonner';
import { useSupporter } from '../../../context/SupporterContext';
import { useSettings } from '../../../context/SettingsContext';
import { useTranslation } from 'react-i18next';
import { version as appVersion } from '../../../../package.json';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../../ui/Dialog';
import { AccessTransparencyDialog, type LocalAccessService } from '../../shared/AccessTransparencyDialog';
import { AboutSettingsTab, AdvancedSettingsTab, EncryptionSettingsTab, LicenseSettingsTab, PrivacySettingsTab, ThemeSettingsTab } from './settings/SettingsTabs';
import { SyncSettingsPanel } from '../sync/SyncSettingsPanel';
import { applyProxySettings, applyVpnSettings } from '../../../services/networkSettings';
import { MotionPane } from '../../shared/MotionPane';
import { LazyFeatureBoundary } from '../../shared/LazyFeatureBoundary';
import { SettingsSession } from './settings/SettingsTabs/SettingsSession';

interface SettingsModalProps {
    ownerId: string | null;
    isOpen: boolean;
    onClose: () => void;
    initialTab?: SettingsTab;
    focusSupporter?: boolean;
    presentation?: 'dialog' | 'page' | 'section';
}

const GeneralSettingsTab = lazy(() => import('./settings/SettingsTabs/GeneralSettingsTab'));
const WebDavSettingsTab = lazy(() => import('./settings/SettingsTabs/WebDavSettingsTab'));
const SharingSettingsTab = lazy(() => import('./settings/SettingsTabs/SharingSettingsTab'));
const ProxySettingsTab = lazy(() => import('./settings/SettingsTabs/ProxySettingsTab'));
const VpnSettingsTab = lazy(() => import('./settings/SettingsTabs/VpnSettingsTab'));
const SettingsControlSearch = lazy(() => import('./settings/SettingsControlSearch'));

export type SettingsTab = 'general' | 'privacy' | 'license' | 'advanced' | 'webdav' | 'themes' | 'proxy' | 'vpn' | 'encryption' | 'sharing' | 'sync' | 'about';

const SETTINGS_ICON_TONES: Record<SettingsTab, string> = {
    general: 'from-[#4d9cff] to-[#0071e3]',
    themes: 'from-[#c084fc] to-[#9333ea]',
    privacy: 'from-[#818cf8] to-[#4f46e5]',
    encryption: 'from-[#34d399] to-[#059669]',
    sharing: 'from-[#38bdf8] to-[#0284c7]',
    sync: 'from-[#2dd4bf] to-[#0d9488]',
    webdav: 'from-[#94a3b8] to-[#475569]',
    proxy: 'from-[#fbbf24] to-[#d97706]',
    vpn: 'from-[#22d3ee] to-[#0891b2]',
    advanced: 'from-[#64748b] to-[#334155]',
    license: 'from-[#fb7185] to-[#e11d48]',
    about: 'from-[#a1a1aa] to-[#52525b]',
};

export function SettingsModal(props: SettingsModalProps) {
    return <OwnedSettingsModal key={props.ownerId ?? 'signed-out'} {...props} />;
}

function OwnedSettingsModal({ ownerId, isOpen, onClose, initialTab = 'general', focusSupporter = false, presentation = 'dialog' }: SettingsModalProps) {
    const { settings, updateSetting, updateSettings, setCrashReportingConsent, resetSettings, isLoaded, persistenceStatus } = useSettings();
    const { t } = useTranslation();
    const { status: supporterStatus } = useSupporter();
    const tabLabel = (tab: SettingsTab) => tab === 'license'
        ? t(supporterStatus.ad_free ? 'supporter_license.purchased_title' : 'supporter_license.nav_title')
        : t(`settings.tab_${tab}`);
    const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
    const [settingsSearch, setSettingsSearch] = useState('');
    const categoryGroups = [
        [t('ui_copy.nav_essentials'), [['general', Globe, 'General transfers language updates'], ['themes', Palette, 'Appearance colors themes']] as const],
        [t('ui_copy.nav_security'), [['privacy', Bug, 'Privacy telemetry crash reports consent'], ['encryption', Shield, 'Encryption vault security auto lock']] as const],
        [t('ui_copy.nav_connections'), [['sync', FolderSync, 'Folder sync local directories Telegram channels'], ['sharing', Link, 'Sharing links local server'], ['webdav', Globe, 'WebDAV server link token'], ['proxy', Shield, 'Proxy network credentials'], ['vpn', Gauge, 'VPN network tuning']] as const],
        [t('settings.tab_advanced'), [['advanced', Gauge, 'REST API proxy VPN WebDAV network integration Finder token port']] as const],
        [t('ui_copy.nav_support'), [['license', Key, 'Supporter lifetime license ad-free ads $5 PayPal recovery purchase'], ['about', Info, 'About diagnostics version updates']] as const],
    ] as const;
    const matchesCategory = (key: SettingsTab, keywords: string) =>
        `${key} ${keywords} ${tabLabel(key)}`.toLowerCase().includes(settingsSearch.trim().toLowerCase());
    const [showGeneralAdvanced, setShowGeneralAdvanced] = useState(false);
    const [accessTransparency, setAccessTransparency] = useState<LocalAccessService | null>(null);
    const modalRef = useRef<HTMLDivElement>(null);
    const [globalDomain, setGlobalDomain] = useState('');
    const [sessionId, setSessionId] = useState(0);
    const requested = isOpen ? initialTab : null;
    const [previousRequest, setPreviousRequest] = useState(requested);
    // Select the requested pane before committing it. Never briefly mount
    // the last tab's effects on reopen or reuse credentials during exit.
    if (requested !== previousRequest) {
        setPreviousRequest(requested);
        if (requested) setActiveTab(requested);
        else {
            setAccessTransparency(null);
            setSessionId(sessionId + 1);
        }
    }
    useEffect(() => {
        const container = modalRef.current;
        if (!isOpen || activeTab !== 'license' || !focusSupporter || !container) return;
        let frame = 0;
        const focusSection = () => {
            const section = container.querySelector<HTMLElement>('#desktop-supporter-section');
            if (!section) return;
            observer.disconnect();
            frame = window.requestAnimationFrame(() => {
                section.scrollIntoView({ block: 'start' });
                section.focus({ preventScroll: true });
            });
        };
        // The license section is loaded on demand, so it may mount after the tab.
        const observer = new MutationObserver(focusSection);
        observer.observe(container, { childList: true, subtree: true });
        focusSection();
        return () => { observer.disconnect(); window.cancelAnimationFrame(frame); };
    }, [activeTab, focusSupporter, isOpen]);
    const [networkApplyFailed, setNetworkApplyFailed] = useState<{ proxy: 'apply' | 'legacy' | null; vpn: boolean }>({ proxy: null, vpn: false });
    const [networkRetry, setNetworkRetry] = useState(0);
    const networkSettingsReady = isLoaded && persistenceStatus !== 'loading' && persistenceStatus !== 'error';
    // Diagnostics state
    const [diagLoading, setDiagLoading] = useState(false);

    // Reset, import and bandwidth edits can affect both native services
    // regardless of which tab is active. Preserve the ordered save queue.
    // Apply only loaded settings; startup defaults must not overwrite native state.
    useEffect(() => {
        if (!networkSettingsReady) return;
        let cancelled = false;
        void applyProxySettings(settings).then(
            () => { if (!cancelled) setNetworkApplyFailed(current => ({ ...current, proxy: null })); },
            error => {
                if (!cancelled) setNetworkApplyFailed(current => ({
                    ...current, proxy: error === 'proxy_legacy_password_requires_clear' ? 'legacy' : 'apply',
                }));
            },
        );
        return () => { cancelled = true; };
    }, [
        networkSettingsReady, networkRetry,
        settings.proxyEnabled, settings.proxyType, settings.proxyHost,
        settings.proxyPort, settings.proxyUsername, settings.proxyPassword,
    ]);

    useEffect(() => {
        if (!networkSettingsReady) return;
        let cancelled = false;
        void applyVpnSettings(settings).then(
            () => { if (!cancelled) setNetworkApplyFailed(current => ({ ...current, vpn: false })); },
            () => { if (!cancelled) setNetworkApplyFailed(current => ({ ...current, vpn: true })); },
        );
        return () => { cancelled = true; };
    }, [
        networkSettingsReady, networkRetry,
        settings.vpnMode, settings.timeoutMultiplier, settings.retryAttempts,
        settings.retryBaseBackoffSec, settings.retryMaxBackoffSec, settings.adaptivePolling,
        settings.pollingMinSec, settings.pollingMaxSec, settings.preferredDC,
        settings.dcFallbackAttempts, settings.floodWaitRespect, settings.peerCacheSize,
        settings.bandwidthLimitUpKBs, settings.bandwidthLimitDownKBs, settings.bandwidth_schedule, settings.bandwidthWindows, settings.chunkSizeKb,
        settings.keepAliveIntervalSec, settings.autoDetectVpn, settings.archiveMaxBytes,
    ]);

    const page = presentation !== 'dialog';
    const section = presentation === 'section';
    const content = <>
                        {!section && <header className={`flex shrink-0 items-center justify-between gap-4 border-b border-app-border-subtle px-5 py-4 sm:px-6 ${page ? '' : 'pe-12 sm:pe-14'}`}>
                            <div className="flex min-w-0 items-baseline gap-2.5">
                                {page
                                    ? <h1 id="settings-page-title" className="text-[19px] font-semibold tracking-[-0.024em] text-app-text">{t('settings.title')}</h1>
                                    : <DialogTitle id="settings-dialog-title" className="text-lg font-semibold tracking-tight text-app-text">{t('settings.title')}</DialogTitle>}
                                {page
                                    ? <h2 className="rounded-full bg-app-surface-sunken px-2.5 py-0.5 text-xs font-medium text-app-text-secondary">{tabLabel(activeTab)}</h2>
                                    : <DialogDescription id="settings-dialog-description" className="text-xs text-app-text-secondary">{tabLabel(activeTab)}</DialogDescription>}
                            </div>
                        </header>}

                        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                        {/* macOS System Settings category rail */}
                        {!section && <aside className="settings-navigation custom-scrollbar max-h-56 shrink-0 overflow-y-auto border-b border-app-border-subtle bg-app-surface-sunken/55 p-3 sm:max-h-none sm:w-60 sm:border-b-0 sm:border-e">
                            <nav aria-label={t('settings.title')}>
                            <div className="relative mb-3.5">
                                <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-app-text-tertiary" />
                                <input value={settingsSearch} onChange={(event) => setSettingsSearch(event.target.value)} type="search" placeholder={t('settings.find_category')} aria-label={t('settings.find_category')} className="quiet-control h-8 w-full rounded-full border border-app-border bg-app-surface ps-8 pe-3 text-xs text-app-text outline-none placeholder:text-app-text-tertiary focus:border-app-accent" />
                            </div>
                            {categoryGroups.map(([group, items]) => {
                                const visibleItems = items.filter(([key, , keywords]) => matchesCategory(key, keywords));
                                if (visibleItems.length === 0) return null;
                                return (
                                    <div key={group} className="mb-3.5">
                                        <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-app-text-tertiary">{group}</div>
                                        {visibleItems.map(([key, Icon]) => (
                                            <button key={key} type="button" aria-current={activeTab === key ? 'page' : undefined} onClick={() => setActiveTab(key)} className={`quiet-control mb-0.5 flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2 text-start text-[13px] font-medium sm:min-h-8.5 ${activeTab === key ? 'bg-app-selected text-app-accent font-semibold' : 'text-app-text-secondary hover:bg-app-hover hover:text-app-text'}`}>
                                                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-gradient-to-b ${SETTINGS_ICON_TONES[key]} text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_1px_2px_rgba(0,0,0,0.14)]`} aria-hidden="true">
                                                    <Icon className="h-3.5 w-3.5" />
                                                </span>
                                                <span className="truncate">{tabLabel(key)}</span>
                                            </button>
                                        ))}
                                    </div>
                                );
                            })}
                            {settingsSearch.trim() && <Suspense fallback={null}><SettingsControlSearch query={settingsSearch}
                                noCategory={categoryGroups.every(([, items]) => items.every(([key, , keywords]) => !matchesCategory(key, keywords)))}
                                openTab={(tab, advanced) => { if (advanced) setShowGeneralAdvanced(true); setActiveTab(tab); }} /></Suspense>}
                            </nav>
                        </aside>}

                        {/* Body */}
                        <div className="relative min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-6 sm:px-8">
                            <div className="mx-auto w-full max-w-3xl">
                            {((activeTab === 'proxy' && networkApplyFailed.proxy) || (activeTab === 'vpn' && networkApplyFailed.vpn)) && (
                                <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-app-danger/30 p-3 text-sm text-app-text">
                                    {activeTab === 'proxy' && networkApplyFailed.proxy === 'legacy' ? (
                                        <span>{t('settings.legacy_proxy_clear', { clear: t('settings.clear') })}</span>
                                    ) : (
                                        <>
                                            <span>{t('common.operation_failed')}</span>
                                            <button type="button" onClick={() => setNetworkRetry(value => value + 1)} className="quiet-control px-3 py-1.5">{t('common.retry')}</button>
                                        </>
                                    )}
                                </div>
                            )}
                            <SettingsSession key={sessionId}>
                                <AnimatePresence mode="sync" initial={false}>
                                    <MotionPane key={activeTab} settingsPane={activeTab} label={tabLabel(activeTab)} className="w-full">
                                        <LazyFeatureBoundary nonModal>
                                            {activeTab === 'general' && (
                                                <GeneralSettingsTab
                                                    showGeneralAdvanced={showGeneralAdvanced}
                                                    openAdvanced={() => setActiveTab('advanced')}
                                                    openAccessInfo={() => setAccessTransparency('rest')}
                                                />
                                            )}
                                            {activeTab === 'proxy' && (
                                                <ProxySettingsTab
                                                    legacyPassword={networkApplyFailed.proxy === 'legacy'}
                                                    retryNetwork={() => setNetworkRetry(value => value + 1)}
                                                />
                                            )}
                                            {activeTab === 'vpn' && <VpnSettingsTab />}
                                            {activeTab === 'webdav' && <WebDavSettingsTab openAccessInfo={() => setAccessTransparency('webdav')} />}
                                            {activeTab === 'sharing' && (
                                                <SharingSettingsTab ownerId={ownerId} globalDomain={globalDomain} setGlobalDomain={setGlobalDomain} />
                                            )}
                                            {activeTab === 'license' && <LicenseSettingsTab />}

                                            {activeTab === 'privacy' && (
                                                <PrivacySettingsTab
                                                    crashReportingEnabled={settings.crashReportingEnabled}
                                                    onCrashReportingChange={() => setCrashReportingConsent(!settings.crashReportingEnabled)}
                                                    settings={settings}
                                                    onSettingsChange={updateSettings}
                                                    onSettingsSyncEnabledChange={enabled => updateSetting('telegramSettingsSyncEnabled', enabled)}
                                                />
                                            )}

                                            {activeTab === 'advanced' && (
                                                <AdvancedSettingsTab
                                                    onOpenApi={() => { setShowGeneralAdvanced(true); setActiveTab('general'); }}
                                                    onOpenWebDav={() => setActiveTab('webdav')}
                                                    onOpenProxy={() => setActiveTab('proxy')}
                                                    onOpenVpn={() => setActiveTab('vpn')}
                                                />
                                            )}
                                            {activeTab === 'encryption' && <EncryptionSettingsTab />}
                                            {activeTab === 'themes' && <ThemeSettingsTab />}
                                            {activeTab === 'sync' && <SyncSettingsPanel />}
                                            {activeTab === 'about' && (
                                                <AboutSettingsTab
                                                    appVersion={appVersion}
                                                    diagnosticsLoading={diagLoading}
                                                    t={t}
                                                    onCopyDiagnostics={async () => {
                                                        setDiagLoading(true);
                                                        try {
                                                            const diagnostics = await invoke<string>('cmd_get_system_diagnostics');
                                                            await navigator.clipboard.writeText(diagnostics);
                                                            toast.success(t('settings.diagnostics_copied'));
                                                        } catch (error) {
                                                            toast.error(t('settings.failed_prefix', { error }));
                                                        } finally {
                                                            setDiagLoading(false);
                                                        }
                                                    }}
                                                />
                                            )}
                                        </LazyFeatureBoundary>
                                    </MotionPane>
                                </AnimatePresence>
                            </SettingsSession>
                            </div>
                        </div>
                        </div>

                        {/* Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-border-subtle px-4 py-3 sm:px-6">
                            <button
                                onClick={resetSettings}
                                className="quiet-control flex min-h-9 items-center gap-1.5 px-2 text-xs font-medium text-app-text-secondary hover:text-app-danger"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                {t('settings.reset_defaults')}
                            </button>
                            <span role="status" className="flex items-center gap-1.5 text-metadata text-app-text-secondary">
                                {persistenceStatus === 'saved' && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                                {t(persistenceStatus === 'saved' ? 'settings.saved' : persistenceStatus === 'saving' ? 'settings.saving' : persistenceStatus === 'error' ? 'common.operation_failed' : 'common.loading')}
                            </span>
                            <button
                                onClick={onClose}
                                className="quiet-control min-h-9 bg-app-accent px-4 text-sm font-medium text-app-accent-contrast hover:bg-app-accent-hover"
                            >
                                {t('settings.done')}
                            </button>
                        </div>
                        {accessTransparency && <AccessTransparencyDialog service={accessTransparency} onClose={() => setAccessTransparency(null)} />}
                    </>;

    if (page) return isOpen ? <div ref={modalRef} role="region" aria-label={section ? tabLabel(activeTab) : undefined} aria-labelledby={section ? undefined : 'settings-page-title'} data-testid="settings-page" className="settings-modal flex h-full min-h-0 w-full flex-col overflow-hidden bg-app-surface text-app-text">{content}</div> : null;

    return <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
        <DialogContent ref={modalRef} aria-labelledby="settings-dialog-title" aria-describedby="settings-dialog-description" className="settings-modal flex h-[min(800px,calc(100dvh-2rem))] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0" onEscapeKeyDown={event => { const targetDialog = (event.target as HTMLElement).closest('[role="dialog"]'); if (accessTransparency || (targetDialog && targetDialog !== modalRef.current)) event.preventDefault(); }}>
            {content}
        </DialogContent>
    </Dialog>;
}
