import { Folder, Download, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface BottomNavBarProps {
  activeTab: 'files' | 'downloads' | 'settings';
  setActiveTab: (tab: 'files' | 'downloads' | 'settings') => void;
  isAndroid?: boolean;
  isTelevision?: boolean;
}

export function BottomNavBar({ activeTab, setActiveTab, isTelevision }: BottomNavBarProps) {
  const { t } = useTranslation();

  const tabs = [
    { id: 'files', labelKey: 'common.files', icon: Folder },
    { id: 'downloads', labelKey: 'common.transfers', icon: Download },
    { id: 'settings', labelKey: 'common.settings', icon: Settings },
  ] as const;

  return (
    <nav aria-label={t('navigation.application')} className={`mac-mobile-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-40 mx-auto grid max-w-md grid-cols-3 gap-1 rounded-full p-1.5 ${isTelevision ? 'tv-primary-nav' : ''}`}>
      {tabs.map(({ id, labelKey, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            aria-current={isActive ? 'page' : undefined}
            aria-label={t(labelKey)}
            className={`quiet-control relative flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 ${
              isActive ? 'bg-app-selected text-app-accent font-semibold' : 'text-app-text-secondary hover:text-app-text'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="whitespace-nowrap text-[11px] font-medium">{t(labelKey)}</span>
          </button>
        );
      })}
    </nav>
  );
}
