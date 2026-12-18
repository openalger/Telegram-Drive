import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Sheet, SheetContent } from '../ui/Sheet';
import { Button } from '../ui/Button';
import type { SupporterPromptTrigger } from '../../services/supporterVisibility';

interface SupporterOfferDialogProps {
  trigger: SupporterPromptTrigger;
  presentation?: 'dialog' | 'bottom-sheet' | 'tv-dialog';
  onClose: () => void;
  onOpenSupporter: () => void;
}

export function SupporterOfferDialog({ trigger, presentation = 'dialog', onClose, onOpenSupporter }: SupporterOfferDialogProps) {
  const { t } = useTranslation();
  const weekly = trigger === 'weekly';
  const titleKey = weekly ? 'supporter_offer.weekly_title' : trigger === 'ad_dismissed' ? 'supporter_offer.ad_dismissed_title' : trigger === 'upload_completed' ? 'supporter_offer.upload_completed_title' : 'supporter_offer.download_completed_title';
  const content = <>
    <DialogHeader><DialogTitle id="supporter-offer-title">{t(titleKey)}</DialogTitle><DialogDescription id="supporter-offer-description">{t(weekly ? 'supporter_offer.weekly_description' : 'supporter_offer.description')}</DialogDescription></DialogHeader>
    <button type="button" onClick={onClose} className="quiet-control absolute end-3 top-3 flex h-9 w-9 items-center justify-center text-app-text-secondary hover:text-app-text" aria-label={t('supporter_offer.close_label')}><X className="h-4 w-4" aria-hidden="true" /></button>
    <div className="space-y-5 overflow-y-auto px-6 py-5">
      {weekly ? <p className="text-sm leading-6 text-app-text-secondary">{t('supporter_offer.weekly_note')}</p> : <>
        <div className="flex flex-wrap items-baseline gap-2 border-b border-app-border-subtle pb-4"><span className="text-2xl font-semibold tracking-tight text-app-text">{t('supporter_offer.price')}</span><span className="text-sm text-app-text-secondary">{t('supporter_offer.price_suffix')}</span></div>
        <p className="text-sm font-medium text-app-text">{t('supporter_offer.free_features')}</p>
        <ul className="space-y-3 text-sm text-app-text-secondary">{(['supporter_offer.benefit_lifetime', 'supporter_offer.benefit_devices', 'supporter_offer.benefit_updates'] as const).map(key => <li key={key} className="flex items-start gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-app-text-secondary" aria-hidden="true" /><span>{t(key)}</span></li>)}</ul>
        <p className="text-xs leading-5 text-app-text-secondary">{t('supporter_offer.project_support')}</p><p className="text-xs leading-5 text-app-text-secondary">{t('supporter_offer.privacy_note')}</p>
      </>}
    </div>
    <DialogFooter><Button size="lg" onClick={onClose}>{t('supporter_offer.secondary_action')}</Button><Button size="lg" variant="primary" onClick={onOpenSupporter}>{t('supporter_offer.primary_action')}</Button></DialogFooter>
  </>;
  const onOpenChange = (open: boolean) => { if (!open) onClose(); };
  return presentation === 'bottom-sheet' ? <Sheet open onOpenChange={onOpenChange}><SheetContent side="bottom" showCloseButton={false} aria-labelledby="supporter-offer-title" aria-describedby="supporter-offer-description" className="mx-auto max-w-lg">{content}</SheetContent></Sheet> : <Dialog open onOpenChange={onOpenChange}><DialogContent showCloseButton={false} aria-labelledby="supporter-offer-title" aria-describedby="supporter-offer-description" className={presentation === 'tv-dialog' ? 'max-w-2xl' : 'max-w-lg'}>{content}</DialogContent></Dialog>;
}
