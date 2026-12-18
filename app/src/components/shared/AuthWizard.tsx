import { signInErrorKey } from './auth/signInError';
import { AccountScope, usesLegacyStore } from '../../context/AccountScope';
import { useConfirm } from '../../context/ConfirmContext';
import { toast } from 'sonner';
import { lazy, Suspense, useContext, useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { motion } from "framer-motion";
import { useMotionPolicy } from "../../context/MotionContext";
import { ShieldCheck, Sun, Moon, ExternalLink, Heart, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogClose } from '../ui/Dialog';
import { load } from '@tauri-apps/plugin-store';
import { useTheme } from '../../context/ThemeContext';
import { open } from '@tauri-apps/plugin-shell';
import {
    AuthCodeStep,
    AuthMethodStep,
    AuthPasswordStep,
    AuthSetupStep,
    type AuthStep,
    type CodeRequestResult,
} from './auth/AuthSteps';

import { Trans, useTranslation } from "react-i18next";
import i18n from '../../i18n';

type QrResult =
    | { status: 'pending'; url?: string; attempt?: number }
    | { status: 'authorized' | 'expired' }
    | { status: 'password_required'; hint?: string | null };

type QrReply = QrResult | string | { success: boolean; next_step?: string };

function qrResult(reply: QrReply): QrResult {
    if (typeof reply === 'string') {
        return reply === '__authorized__' ? { status: 'authorized' } : { status: 'pending', url: reply };
    }
    if ('status' in reply) return reply;
    if (reply.next_step === 'password') return { status: 'password_required' };
    return reply.success ? { status: 'authorized' } : { status: 'pending' };
}

const AccountTrigger = lazy(() => import('../desktop/dashboard/AccountTrigger').then(m => ({default: m.AccountTrigger})));
const OfflineFileRecovery = lazy(() => import('./OfflineFileRecovery'));
const WindowTitlebar = lazy(() => import('../desktop/dashboard/WindowTitlebar').then(m => ({ default: m.WindowTitlebar })));

function AuthThemeToggle() {
    useTranslation();
    const { theme, toggleTheme } = useTheme();
    return (
        <button
            onClick={toggleTheme}
            type="button"
            className="quiet-control flex min-h-11 min-w-11 items-center justify-center text-app-text-secondary hover:bg-app-hover hover:text-app-text"
            title={theme === 'dark' ? i18n.t("common.switch_light") : i18n.t("common.switch_dark")}
            aria-label={theme === 'dark' ? i18n.t("common.switch_light") : i18n.t("common.switch_dark")}
        >
            {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
            ) : (
                <Moon className="h-4 w-4" />
            )}
        </button>
    );
}
export function AuthWizard({ onLogin }: { onLogin: () => void }) {
    const { t } = useTranslation();
    const { reducedMotion, transition } = useMotionPolicy();
    const profiles = useContext(AccountScope);
    const { confirm } = useConfirm();
    const signOut = async () => {
        if (!await confirm({ title: t('common.sign_out'), message: t('accounts.sign_out'), confirmText: t('common.sign_out'), variant: 'danger' })) return;
        try {
            const outcome = await invoke<{ remote_session_revoked: boolean }>('cmd_logout');
            if (!outcome.remote_session_revoked) toast.warning(t('common.signout_remote_unconfirmed'));
        } catch {
            toast.error(t('common.operation_failed'));
        }
    };
    const isBrowser = typeof window !== 'undefined' && !('__TAURI_INTERNALS__' in window);

    if (isBrowser) {
        return (
            <div className="flex h-full items-center justify-center bg-app-canvas p-6 text-center text-app-text">
              <div className="max-w-md p-6">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-container bg-app-danger/10">
                    <ShieldCheck className="h-6 w-6 text-app-danger" />
                </div>
                <h1 className="text-app-title font-semibold text-app-text">{t('auth.desktop_required')}</h1>
                <p className="mx-auto mt-2 max-w-sm text-ui leading-relaxed text-app-text-secondary">
                    {t('auth.desktop_required_desc')}
                </p>
                <div className="mt-5 rounded-control border border-app-border bg-app-surface-sunken/40 p-3 text-metadata text-app-text-secondary">
                    {t('auth.open_window_prompt')}
                </div>
              </div>
            </div>
        )
    }

    const [step, setStep] = useState<AuthStep>("setup");
    const [loading, setLoading] = useState(false);

    const [apiId, setApiId] = useState("");
    const [apiHash, setApiHash] = useState("");

    const [phone, setPhone] = useState("");
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [floodWait, setFloodWait] = useState<number | null>(null);
    const [showHelp, setShowHelp] = useState(false);
    const [showRecovery, setShowRecovery] = useState(false);
    const [showDonate, setShowDonate] = useState(false);
    const isMobile = typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent.toLowerCase());
    const [loginMethod, setLoginMethod] = useState<'phone' | 'qr'>(() => isMobile ? 'phone' : 'qr');
    const [codeDelivery, setCodeDelivery] = useState<CodeRequestResult | null>(null);
    const [resendWait, setResendWait] = useState(0);

    useEffect(() => {
        if (isMobile && loginMethod !== 'phone') {
            setLoginMethod('phone');
        }
    }, [isMobile, loginMethod]);
    const [qrUrl, setQrUrl] = useState<string | null>(null);
    const [qrPolling, setQrPolling] = useState(false);
    const [passwordHint, setPasswordHint] = useState<string | null>(null);
    const qrRun = useRef<{ timer?: number } | null>(null);

    useEffect(() => () => {
        window.clearTimeout(qrRun.current?.timer);
        qrRun.current = null;
    }, []);

    const stopQr = () => {
        window.clearTimeout(qrRun.current?.timer);
        qrRun.current = null;
        setQrPolling(false);
        setQrUrl(null);
    };

    const leaveQr = () => {
        if (loginMethod !== 'qr') return;
        stopQr();
        setPasswordHint(null);
        setLoading(false);
        void invoke('cmd_auth_cancel_code').catch(() => {});
    };


    useEffect(() => {
        if (!floodWait) return;
        const interval = setInterval(() => {
            setFloodWait(prev => {
                if (prev === null || prev <= 1) return null;
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [floodWait]);

    useEffect(() => {
        if (resendWait <= 0) return;
        const interval = setInterval(() => {
            setResendWait((previous) => Math.max(0, previous - 1));
        }, 1000);
        return () => clearInterval(interval);
    }, [resendWait]);

    useEffect(() => {
        if (!usesLegacyStore(profiles)) return;
        const initStore = async () => {
            try {
                const store = await load('config.json');
                const savedId = await store.get<string>('api_id');
                const legacyHash = await store.get<string>('api_hash');
                let savedHash: string | null = null;
                let secureLoadFailed = false;
                try {
                    savedHash = await invoke<string | null>('cmd_load_api_hash');
                } catch {
                    // A legacy value can still be used for this launch without
                    // deleting it. New values are never written back as JSON.
                    savedHash = legacyHash ?? null;
                    secureLoadFailed = true;
                }

                if ((!savedHash || secureLoadFailed) && legacyHash) {
                    // Delete the legacy plaintext copy only after the platform
                    // credential manager confirms the migration succeeded.
                    try {
                        await invoke('cmd_store_api_hash', { apiHash: legacyHash });
                        savedHash = legacyHash;
                        try {
                            await store.delete('api_hash');
                            await store.save();
                        } catch {
                            // Secure storage already succeeded. Keep using it and
                            // retry legacy cleanup on the next launch.
                        }
                    } catch {
                        // Keep the legacy value for this launch and retry secure
                        // migration next time; never delete the only working copy.
                        savedHash = legacyHash;
                    }
                }

                if (savedId && savedHash) {
                    setApiId(savedId);
                    setApiHash(savedHash);
                }
            } catch {
                // config not found, starting fresh
            }
        };
        initStore();
    }, []);

    const saveCredentials = async () => {
        await invoke('cmd_store_api_hash', { apiHash });
        if (!usesLegacyStore(profiles)) return;
        const store = await load('config.json');
        await store.set('api_id', apiId);
        await store.delete('api_hash');
        await store.save();
    };

    const handleSetupSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (apiId.includes(' ') || apiHash.includes(' ')) {
            setError(t('auth_copy.no_spaces'));
            return;
        }

        if (!apiId || !apiHash) {
            setError(t('auth_copy.credentials_required'));
            return;
        }
        setError(null);
        try {
            await saveCredentials();
        } catch {
            setError(t('common.operation_failed'));
            return;
        }
        setStep("phone");
        setLoginMethod(isMobile ? 'phone' : 'qr');
        setQrUrl(null);
        setQrPolling(false);
        if (!isMobile) void handleQrLogin();
    };

    const handleQrLogin = async () => {
        stopQr();
        setPasswordHint(null);
        setError(null);
        const id = parseInt(apiId, 10);
        if (Number.isNaN(id)) { setError(t('auth_copy.id_number')); return; }
        const run: { timer?: number } = {};
        qrRun.current = run;

        // Schedule the next poll only after this request returns. A newer
        // attempt, method change or unmount invalidates outstanding replies.
        const request = async (poll: boolean, attempt?: number): Promise<void> => {
            if (qrRun.current !== run) return;
            if (!poll) setLoading(true);
            try {
                const command = poll ? 'cmd_auth_qr_poll' : 'cmd_auth_qr_login';
                const reply = await invoke<QrReply>(command, { apiId: id, apiHash, attempt });
                if (qrRun.current !== run) return;
                setLoading(false);
                const result = qrResult(reply);
                switch (result.status) {
                    case 'pending':
                        if (result.url) setQrUrl(result.url);
                        setQrPolling(true);
                        run.timer = window.setTimeout(() => void request(true, result.attempt ?? attempt), 3000);
                        break;
                    case 'expired':
                        setQrUrl(null);
                        setQrPolling(false);
                        if (poll) await request(false);
                        else setError(t('action_errors.expired'));
                        break;
                    case 'authorized':
                        stopQr();
                        onLogin();
                        break;
                    case 'password_required':
                        stopQr();
                        setPassword("");
                        setPasswordHint(result.hint ?? null);
                        setStep("password");
                        break;
                }
            } catch (err: unknown) {
                if (qrRun.current !== run) return;
                stopQr();
                setLoading(false);
                handleAuthError(err);
            }
        };
        await request(false);
    };

    const applyCodeRequestResult = (codeRequest: CodeRequestResult) => {
        if (codeRequest.status === "authorized") {
            onLogin();
            return;
        }

        setCode("");
        setCodeDelivery(codeRequest);
        setResendWait(Math.max(0, codeRequest.resendAfterSeconds ?? 0));
        setStep("code");
    };

    const handleAuthError = (err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        const floodMatch = message.match(/FLOOD_WAIT_(\d+)/);
        if (floodMatch) {
            setFloodWait(Number.parseInt(floodMatch[1], 10));
            return;
        }
        const wait = message.match(/^The code can be resent in (\d+) seconds\.$/);
        if (wait) {
            setResendWait(Number(wait[1]));
            return;
        }
        const key = signInErrorKey(message);
        if (key === 'action_errors.expired' && /No (?:active phone login|password session found)/i.test(message)) {
            setCode('');
            setPassword('');
            setPasswordHint(null);
            setCodeDelivery(null);
            setResendWait(0);
            setQrPolling(false);
            setQrUrl(null);
            setLoginMethod('phone');
            setStep('phone');
        }
        setError(t(key));
    };

    const handlePhoneSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const idInt = parseInt(apiId, 10);
            if (Number.isNaN(idInt)) { setError(t('auth_copy.id_number')); return; }

            const codeRequest = await invoke<CodeRequestResult>("cmd_auth_request_code", {
                phone,
                apiId: idInt,
                apiHash: apiHash
            });
            applyCodeRequestResult(codeRequest);
        } catch (err: unknown) {
            handleAuthError(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCodeSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const signInResult = await invoke<{ success: boolean; next_step?: string }>("cmd_auth_sign_in", { code });
            if (signInResult.success) {
                onLogin();
            } else if (signInResult.next_step === "password") {
                setStep("password");
            } else {
                setError(t('common.operation_failed'));
            }
        } catch (err: unknown) {
            handleAuthError(err);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setPassword("");
        try {
            const passwordResult = await invoke<{ success: boolean; next_step?: string }>("cmd_auth_check_password", { password });
            if (passwordResult.success) {
                onLogin();
            } else {
                setError(t('common.operation_failed'));
            }
        } catch (err: unknown) {
            handleAuthError(err);
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async () => {
        if (resendWait > 0 || loading) return;
        setLoading(true);
        setError(null);
        try {
            const codeRequest = await invoke<CodeRequestResult>("cmd_auth_resend_code");
            applyCodeRequestResult(codeRequest);
        } catch (err: unknown) {
            handleAuthError(err);
        } finally {
            setLoading(false);
        }
    };

    const handleChangePhone = async () => {
        stopQr();
        setPasswordHint(null);
        setLoginMethod("phone");
        try {
            await invoke("cmd_auth_cancel_code");
        } catch {
            // Cancellation is best-effort; local backend state is always cleared.
        }
        setCode("");
        setCodeDelivery(null);
        setResendWait(0);
        setError(null);
        setStep("phone");
    };

    const handleUseQrInstead = () => {
        setCode("");
        setCodeDelivery(null);
        setResendWait(0);
        setError(null);
        setStep("phone");
        setLoginMethod("qr");
        setQrUrl(null);
        setQrPolling(false);
        void handleQrLogin();
    };

    const handleOpenFragment = async () => {
        if (!codeDelivery?.fragmentUrl) return;
        try {
            const target = new URL(codeDelivery.fragmentUrl);
            const isFragment = target.protocol === "https:"
                && (target.hostname === "fragment.com" || target.hostname.endsWith(".fragment.com"));
            if (!isFragment) throw new Error(t('auth.fragment_url_invalid'));
            await open(target.toString());
        } catch {
            setError(t("auth.fragment_url_invalid"));
        }
    };

    const deliveryMessage = (() => {
        if (!codeDelivery) return "";
        const hint = codeDelivery.destinationHint ?? "";
        switch (codeDelivery.delivery) {
            case "telegram_app": return t("auth.code_sent_telegram_app");
            case "sms": return t("auth.code_sent_sms");
            case "call": return t("auth.code_sent_call");
            case "flash_call": return t("auth.code_sent_flash_call", { hint });
            case "missed_call": return t("auth.code_sent_missed_call", { hint });
            case "email": return t("auth.code_sent_email", { hint });
            case "fragment": return t("auth.code_sent_fragment");
            case "sms_word": return t("auth.code_sent_sms_word", { hint });
            case "sms_phrase": return t("auth.code_sent_sms_phrase", { hint });
            case "email_setup":
            case "firebase":
            default: return t("auth.code_delivery_unsupported");
        }
    })();

    const signingIn = step !== 'setup';
    const stageTitle = step === 'setup' ? t('auth.getting_started') : step === 'phone' ? t('auth.sign_in') : step === 'code' ? t('auth.telegram_code') : t('auth.cloud_password');

    return (
        <div className="auth-gradient flex h-full w-full flex-col overflow-y-auto text-app-text">
            {!isMobile ? (
                <Suspense fallback={null}>
                    <WindowTitlebar mode="auth" />
                </Suspense>
            ) : (
                <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-app-border-subtle bg-app-surface/85 px-4 pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl sm:px-6">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <img src="/logo.svg" alt="" aria-hidden="true" className="h-7 w-7 shrink-0" />
                        <span className="truncate text-sm font-semibold">{t('common.app_title')}</span>
                    </div>
                    <div className="flex min-w-0 items-center gap-1">
                        {!!profiles?.profiles.length && <Suspense fallback={null}><AccountTrigger onLogout={signOut} /></Suspense>}
                        <AuthThemeToggle />
                    </div>
                </header>
            )}
            <div className="mx-auto my-auto w-full max-w-[468px] px-4 py-8 sm:px-6 sm:py-10">
                <div className="auth-glass flex flex-col rounded-[20px] p-6 sm:p-8">
                    {!isMobile && !!profiles?.profiles.length && (
                        <div className="mb-4 flex justify-end">
                            <Suspense fallback={null}><AccountTrigger onLogout={signOut} /></Suspense>
                        </div>
                    )}
                    <div>
                        <ol className="mb-8 grid grid-cols-2 gap-4 text-xs" aria-label={t('drive_intro.progress_label')}>
                            {[t('auth.getting_started'), t('auth.sign_in')].map((label, index) => (
                                <li key={label} aria-current={Number(signingIn) === index ? 'step' : undefined} className={`flex min-w-0 items-center gap-2 border-t-2 pt-3 ${Number(signingIn) >= index ? 'border-app-accent text-app-text' : 'border-app-border text-app-text-secondary'}`}>
                                    <span className="shrink-0 font-mono">{index + 1}</span><span>{label}</span>
                                </li>
                            ))}
                        </ol>
                        <h1 className="mb-6 break-words text-2xl font-semibold tracking-tight">{stageTitle}</h1>
                        <>
                            {floodWait ? (
                                <motion.div
                                    key="flood"
                                    data-ui-motion
                                    initial={reducedMotion ? false : { opacity: 0 }}
                                    transition={transition(120)}
                                    animate={{ opacity: 1 }}
                                    className="space-y-5 py-4 text-center"
                                >
                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-container border border-app-danger/25 bg-app-danger/10 text-app-danger">
                                        <Clock className="h-5 w-5" aria-hidden="true" />
                                    </div>
                                    <div>
                                        <h2 className="text-app-title font-semibold text-app-text">{i18n.t("auth.too_many_requests")}</h2>
                                        <p className="mt-2 text-ui text-app-text-secondary">{i18n.t("auth.flood_wait_msg")}</p>
                                        <p className="text-ui text-app-text-secondary">{i18n.t("auth.please_wait")}</p>
                                    </div>

                                    <div className="flex items-center justify-center font-mono text-3xl font-semibold tabular-nums text-app-accent">
                                        {Math.floor(floodWait / 60)}:{(floodWait % 60).toString().padStart(2, '0')}
                                    </div>

                                    <p className="mt-4 text-metadata text-app-danger">
                                        {i18n.t("auth.timer_reset_warning")}
                                    </p>
                                </motion.div>
                            ) : (
                                <>
                                    {step === "setup" && (
                                        <AuthSetupStep
                                            apiId={apiId}
                                            apiHash={apiHash}
                                            isMobile={isMobile}
                                            onApiIdChange={setApiId}
                                            onApiHashChange={setApiHash}
                                            onSubmit={handleSetupSubmit}
                                            onShowHelp={() => setShowHelp(true)}
                                            onDevLogin={onLogin}
                                        />
                                    )}
                                    {step === "phone" && (
                                        <AuthMethodStep
                                            isMobile={isMobile}
                                            loginMethod={loginMethod}
                                            loading={loading}
                                            phone={phone}
                                            qrUrl={qrUrl}
                                            qrPolling={qrPolling}
                                            onPhoneChange={setPhone}
                                            onSelectPhone={() => { leaveQr(); setLoginMethod("phone"); setError(null); }}
                                            onSelectQr={() => { setLoginMethod("qr"); setError(null); void handleQrLogin(); }}
                                            onPhoneSubmit={handlePhoneSubmit}
                                            onQrLogin={() => { void handleQrLogin(); }}
                                            onBack={() => { leaveQr(); setStep("setup"); }}
                                        />
                                    )}
                                    {step === "code" && (
                                        <AuthCodeStep
                                            codeDelivery={codeDelivery}
                                            deliveryMessage={deliveryMessage}
                                            code={code}
                                            loading={loading}
                                            resendWait={resendWait}
                                            isMobile={isMobile}
                                            onCodeChange={setCode}
                                            onSubmit={handleCodeSubmit}
                                            onOpenFragment={() => { void handleOpenFragment(); }}
                                            onResend={() => { void handleResendCode(); }}
                                            onUseQr={handleUseQrInstead}
                                            onChangePhone={() => { void handleChangePhone(); }}
                                        />
                                    )}
                                    {step === "password" && (
                                        <AuthPasswordStep
                                            password={password}
                                            hint={passwordHint}
                                            loading={loading}
                                            onPasswordChange={setPassword}
                                            onSubmit={handlePasswordSubmit}
                                            onBack={() => {
                                                // The login code was consumed when Telegram asked for the
                                                // password, so going back restarts from the sign-in method.
                                                setPassword("");
                                                void handleChangePhone();
                                            }}
                                        />
                                    )}
                                </>
                            )}
                        </>

                        {error && (
                            <motion.div
                                data-ui-motion
                                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                                transition={transition(120)}
                                animate={{ opacity: 1, y: 0 }}
                                role="alert"
                                className="mt-4 flex items-start gap-2.5 rounded-control border border-app-danger/30 bg-app-danger/10 p-3"
                            >
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-app-danger" aria-hidden="true" />
                                <p className="text-ui leading-snug text-app-danger">{error}</p>
                            </motion.div>
                        )}
                    </div>

                    <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-app-border pt-4">
                        <button type="button" className="quiet-control auth-secondary-action min-h-11" onClick={() => setShowHelp(true)}>{t('drive_intro.help')}</button>
                        <button type="button" className="quiet-control auth-secondary-action min-h-11" onClick={() => void open('https://github.com/caamer20/Telegram-Drive/blob/main/PRIVACY.md').catch(() => toast.error(t('common.operation_failed')))}>{t('auth_copy.privacy')}</button>
                        <button type="button" className="quiet-control auth-secondary-action px-2.5" onClick={() => setShowRecovery(true)}>
                            {t('common.offline_files')}
                        </button>
                        {showRecovery && <Suspense fallback={null}><OfflineFileRecovery onClose={() => setShowRecovery(false)} /></Suspense>}
                        <button
                            type="button"
                            onClick={() => setShowDonate(true)}
                            className="quiet-control auth-secondary-action px-2.5"
                        >
                            <Heart className="h-3.5 w-3.5 text-app-danger" aria-hidden="true" />
                            {i18n.t("auth.donate")}
                        </button>
                    </div>
                </div>
            </div>

            <Dialog open={showHelp} onOpenChange={setShowHelp}>
                <DialogContent showCloseButton={false} className="max-h-[85dvh] max-w-lg overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{t('auth.getting_started')}</DialogTitle>
                        <DialogDescription>{t('auth_copy.help_intro')}</DialogDescription>
                    </DialogHeader>

                            <div className="space-y-5 p-6 text-app-text">

                                <div className="space-y-2">
                                    <h3 className="flex items-center gap-2 text-ui font-semibold">
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-app-accent text-badge font-semibold text-app-accent-contrast">1</span>
                                        {t('auth_copy.portal_heading')}
                                    </h3>
                                    <p className="ms-7 text-ui leading-relaxed text-app-text-secondary">
                                        <Trans i18nKey="auth_copy.portal_instruction" components={{ portal: <button type="button" onClick={(e) => { e.preventDefault(); open('https://my.telegram.org'); }} className="cursor-pointer text-app-accent underline hover:text-app-text" /> }} />
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <h3 className="flex items-center gap-2 text-ui font-semibold">
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-app-accent text-badge font-semibold text-app-accent-contrast">2</span>
                                        {t('auth_copy.create_heading')}
                                    </h3>
                                    <p className="ms-7 text-ui leading-relaxed text-app-text-secondary">
                                        {t('auth_copy.create_instruction')}
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <h3 className="flex items-center gap-2 text-ui font-semibold">
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-app-accent text-badge font-semibold text-app-accent-contrast">3</span>
                                        {t('auth_copy.copy_heading')}
                                    </h3>
                                    <p className="ms-7 text-ui leading-relaxed text-app-text-secondary">
                                        {t('auth_copy.copy_instruction', { apiId: t('auth.api_id'), apiHash: t('auth.api_hash') })}
                                    </p>
                                </div>

                                <div className="rounded-control border border-app-border bg-app-surface-sunken/35 p-3">
                                    <p className="text-metadata leading-relaxed text-app-text-secondary">
                                        <button type="button" className="font-semibold text-app-accent underline" aria-label={t('settings.tab_privacy')}
                                            onClick={() => void open('https://github.com/caamer20/Telegram-Drive/blob/main/PRIVACY.md').catch(() => toast.error(t('common.operation_failed')))}>
                                            {t('auth_copy.privacy')}
                                        </button>{' '}{t('auth.privacy_note')}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={(e) => { e.preventDefault(); open('https://my.telegram.org'); }}
                                    className="quiet-control auth-primary-action"
                                >
                                    <ExternalLink className="w-4 h-4" />
                                    {t('auth_copy.open_portal')}
                                </button>
                            </div>
                    <DialogClose asChild><button type="button" aria-label={t('auth.close_help')} className="quiet-control mx-6 mb-6 min-h-11 border border-app-border text-sm">{t('common.close')}</button></DialogClose>
                </DialogContent>
            </Dialog>
            <Dialog open={showDonate} onOpenChange={setShowDonate}>
                <DialogContent showCloseButton={false} className="max-w-sm">
                    <DialogHeader><DialogTitle>{t('supporter_license.auth_title')}</DialogTitle><DialogDescription>{t('supporter_license.auth_description')}</DialogDescription></DialogHeader>

                            <div className="space-y-4 p-5 text-center">

                                <div className="space-y-4">
                                    <a href="#" onClick={(e) => { e.preventDefault(); open('https://link.trustwallet.com/send?address=ltc1q6wkr5ac4u0pxx4hx7xgwn0gsaku25ws0df73rp&asset=c2'); }} className="block hover:opacity-80 transition-opacity">
                                        <img src="/donation/ltc.svg" alt={t('supporter_license.donate_ltc')} className="mx-auto h-[28px]" />
                                    </a>

                                    <a href="#" onClick={(e) => { e.preventDefault(); open('https://link.trustwallet.com/send?asset=c0&address=bc1q5pt7m2fk6w0dzsnf6vvd5k6nw5k44785286ujy'); }} className="block hover:opacity-80 transition-opacity">
                                        <img src="/donation/btc.svg" alt={t('supporter_license.donate_btc')} className="mx-auto h-[28px]" />
                                    </a>
                                    <p className="text-metadata leading-5 text-app-text-tertiary">{t('supporter_license.auth_crypto_note')}</p>
                                </div>
                            </div>
                    <DialogClose asChild><button type="button" aria-label={t('supporter_license.auth_close')} className="quiet-control mx-6 mb-6 min-h-11 border border-app-border text-sm">{t('common.close')}</button></DialogClose>
                </DialogContent>
            </Dialog>
        </div>
    );
}
