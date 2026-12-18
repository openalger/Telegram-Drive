import { Sheet, SheetContent, SheetTitle, SheetHeader, SheetDescription } from '../ui/Sheet';
import { X } from 'lucide-react';
import i18n from '../../i18n';

export interface ActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  destructive?: boolean;
}

interface ActionPopoverProps {
  actions: ActionItem[];
  onClose: () => void;
  title?: string;
}

/**
 * A bottom-sheet-style action popover for mobile, replacing swipe-to-reveal.
 * Tapping a file's ⋮ button opens this popover with contextual actions.
 */
export function ActionPopover({ actions, onClose, title }: ActionPopoverProps) {
  return (
    <Sheet open onOpenChange={open => { if (!open) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="break-words">{title ?? i18n.t('ui_copy.file_actions')}</SheetTitle>
          <SheetDescription className="sr-only">{i18n.t('ui_copy.file_actions')}</SheetDescription>
        </SheetHeader>

        <div className="space-y-1 px-4 py-2">
          {actions.map((action, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                action.onClick();
                onClose();
              }}
              className={`quiet-control flex min-h-12 w-full cursor-pointer items-center gap-3 px-2 py-3 text-start text-sm font-medium ${action.destructive ? 'text-app-danger hover:bg-app-danger/10' : 'text-app-text hover:bg-app-hover'}`}
            >
              {action.icon && <span className="shrink-0">{action.icon}</span>}
              {action.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="quiet-control mx-4 mb-4 mt-2 flex min-h-11 cursor-pointer items-center justify-center gap-2 border border-app-border px-4 text-sm font-medium text-app-text-secondary hover:bg-app-hover hover:text-app-text"
        >
          <X className="h-4 w-4" />
          {i18n.t("common.cancel")}
        </button>
      </SheetContent>
    </Sheet>
  );
}
