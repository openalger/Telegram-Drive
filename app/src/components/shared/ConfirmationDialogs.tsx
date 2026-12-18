import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Button } from '../ui/Button';
import type { ConfirmOptions, SecretPromptOptions } from '../../context/ConfirmContext';
import type { DownloadCollisionPolicy } from '../../types/transfers';

interface Props {
  isOpen: boolean;
  collisionOpen: boolean;
  options: ConfirmOptions;
  onConfirm: () => void;
  onCancel: () => void;
  onCollision: (policy: DownloadCollisionPolicy | null) => void;
  secretOptions: SecretPromptOptions | null;
  onSecret: (value: string | null) => void;
}

function SecretPromptDialog({ options, onSecret }: { options: SecretPromptOptions; onSecret: (value: string | null) => void }) {
  const { t } = useTranslation();
  const [secret, setSecret] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (new TextEncoder().encode(secret).length < (options.minBytes ?? 1)) {
      setProblem(t('settings.min_passphrase_length'));
      return;
    }
    if (options.confirmEntry && confirmation !== secret) {
      setProblem(t('settings.passphrases_no_match'));
      return;
    }
    onSecret(secret);
  };
  const field = 'quiet-control h-11 w-full border border-app-border bg-app-surface px-3 text-sm text-app-text outline-none focus:border-app-accent';
  return <Dialog open onOpenChange={open => { if (!open) onSecret(null); }}>
    <DialogContent showCloseButton={false} className="max-w-sm" aria-labelledby="secret-prompt-title" aria-describedby={options.message ? 'secret-prompt-message' : undefined}>
      <form onSubmit={submit} className="flex min-h-0 flex-col">
        <DialogHeader><DialogTitle id="secret-prompt-title">{options.title}</DialogTitle>{options.message && <DialogDescription id="secret-prompt-message" className="whitespace-pre-line">{options.message}</DialogDescription>}</DialogHeader>
        <div className="space-y-3 p-6">
          <input type="password" autoFocus autoComplete="off" spellCheck={false} aria-labelledby="secret-prompt-title" value={secret} onChange={event => { setSecret(event.target.value); setProblem(null); }} className={field} />
          {options.confirmEntry && <input type="password" autoComplete="off" spellCheck={false} aria-label={t('settings.confirm_passphrase')} placeholder={t('settings.confirm_passphrase')} value={confirmation} onChange={event => { setConfirmation(event.target.value); setProblem(null); }} className={field} />}
          {problem && <p role="alert" className="text-sm text-app-danger">{problem}</p>}
        </div>
        <DialogFooter><Button size="lg" onClick={() => onSecret(null)}>{t('common.cancel')}</Button><Button type="submit" size="lg" variant="primary" disabled={!secret}>{options.confirmText || t('common.confirm')}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

export default function ConfirmationDialogs({ isOpen, collisionOpen, options, onConfirm, onCancel, onCollision, secretOptions, onSecret }: Props) {
  const { t } = useTranslation();
  const [collisionPolicy, setCollisionPolicy] = useState<DownloadCollisionPolicy>('keep_both');
  return <>
    <Dialog open={isOpen} onOpenChange={open => { if (!open) onCancel(); }}>
      <DialogContent showCloseButton={false} className="max-w-sm" aria-labelledby="confirm-dialog-title">
        <DialogHeader><DialogTitle id="confirm-dialog-title">{options.title}</DialogTitle><DialogDescription className="whitespace-pre-line">{options.message}</DialogDescription></DialogHeader>
        <DialogFooter><Button size="lg" onClick={onCancel}>{options.cancelText || t('common.cancel')}</Button><Button size="lg" variant={options.variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>{options.confirmText || t('common.confirm')}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={collisionOpen} onOpenChange={open => { if (!open) onCollision(null); }}>
      <DialogContent showCloseButton={false} className="max-w-md" aria-labelledby="download-collision-title">
        <DialogHeader><DialogTitle id="download-collision-title">{t('downloadCollision.title')}</DialogTitle><DialogDescription>{t('downloadCollision.description')}</DialogDescription></DialogHeader>
        <fieldset className="space-y-2 overflow-y-auto p-6"><legend className="sr-only">{t('downloadCollision.title')}</legend>
          {(['keep_both', 'skip', 'replace'] as const).map(policy => <label key={policy} className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-md border px-3 py-3 ${collisionPolicy === policy ? 'border-app-accent bg-app-selected' : 'border-app-border hover:bg-app-hover'}`}>
            <input type="radio" name="download-collision" value={policy} checked={collisionPolicy === policy} onChange={() => setCollisionPolicy(policy)} className="mt-1 accent-[var(--color-app-accent)]" />
            <span><span className="block text-sm font-medium">{t(`downloadCollision.${policy}`)}</span><span className="mt-1 block text-xs leading-5 text-app-text-secondary">{t(`downloadCollision.${policy}_description`)}</span></span>
          </label>)}
        </fieldset>
        <DialogFooter><Button size="lg" onClick={() => onCollision(null)}>{t('common.cancel')}</Button><Button size="lg" variant={collisionPolicy === 'replace' ? 'danger' : 'primary'} onClick={() => onCollision(collisionPolicy)}>{t(collisionPolicy === 'replace' ? 'downloadCollision.replace_confirm' : 'downloadCollision.continue')}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    {secretOptions && <SecretPromptDialog options={secretOptions} onSecret={onSecret} />}
  </>;
}
