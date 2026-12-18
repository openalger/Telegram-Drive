import i18n from '../../../i18n';
import {useTranslation} from 'react-i18next';
import { useState } from 'react';
import { ArrowRight, CheckCircle2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../ui/Dialog';

const introductionSteps = [
  { id: 'upload', titleKey: 'drive_intro.drive_title', bodyKey: 'drive_intro.drive_body', taskKey: 'common.upload_file', detailKey: 'first_file_guide.upload_description' },
  { id: 'download', titleKey: 'drive_intro.folders_title', bodyKey: 'drive_intro.folders_body', taskKey: 'transfer_copy.download_file', detailKey: 'first_file_guide.download_description' },
  { id: 'open', titleKey: 'drive_intro.protection_title', bodyKey: 'drive_intro.protection_body', taskKey: 'files.open', detailKey: 'first_file_guide.open_description' },
];

interface DriveConceptTourProps {
  onFinish: () => void;
  onSkip?: () => void;
  onOpenHelp: () => void;
}

export function DriveConceptTour({ onFinish, onSkip = onFinish, onOpenHelp }: DriveConceptTourProps) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const steps = introductionSteps;
  const step = steps[index];
  const isLastStep = index === steps.length - 1;

  return (
    <Dialog open onOpenChange={open => { if (!open) onSkip(); }}>
      <DialogContent showCloseButton={false} className="max-w-lg">
        <DialogHeader>
          <p className="text-xs text-app-text-secondary">{t('drive_intro.progress', { current: index + 1, total: steps.length })}</p>
          <DialogTitle>{t(step.titleKey)}</DialogTitle>
          <DialogDescription>{t(step.bodyKey)}</DialogDescription>
          <button type="button" onClick={onSkip} className="quiet-control absolute end-4 top-4 flex min-h-11 min-w-11 items-center justify-center text-app-text-secondary" aria-label={t('drive_intro.skip')}><X className="h-4 w-4" /></button>
        </DialogHeader>
        <div className="space-y-5 overflow-y-auto p-6">
          <h2 className="text-xl font-semibold text-app-text">{t(step.taskKey)}</h2>
          <p className="text-sm leading-6 text-app-text-secondary">{t(step.detailKey)}</p>
          <ol className="divide-y divide-app-border" aria-label={t('drive_intro.progress_label')}>
            {steps.map((item, stepIndex) => <li key={item.id} aria-current={stepIndex === index ? 'step' : undefined} className={`flex items-center gap-3 py-3 text-sm ${stepIndex === index ? 'font-medium text-app-text' : 'text-app-text-secondary'}`}>
              {stepIndex < index ? <CheckCircle2 className="h-4 w-4 shrink-0 text-app-accent" aria-hidden="true" /> : <span className="w-4 shrink-0 text-center font-mono text-xs">{stepIndex + 1}</span>}
              {t(item.taskKey)}
            </li>)}
          </ol>
        </div>
        <DialogFooter className="justify-between">
          <button type="button" onClick={onOpenHelp} className="quiet-control min-h-11 px-3 text-sm text-app-text-secondary">{t('drive_intro.help')}</button>
          <button type="button" onClick={() => isLastStep ? onFinish() : setIndex(value => value + 1)} className="quiet-control flex min-h-11 items-center gap-2 bg-app-accent px-4 text-sm font-semibold text-app-accent-contrast">{isLastStep ? i18n.t('ui_copy.finish') : i18n.t('workspace.next')}<ArrowRight className="h-4 w-4 rtl:rotate-180" /></button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
