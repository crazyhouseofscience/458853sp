import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface SlideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  side: 'left' | 'right';
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
}

export const SlideDrawer: React.FC<SlideDrawerProps> = ({
  isOpen,
  onClose,
  side,
  title,
  subtitle,
  widthClass = 'w-[300px] sm:w-[340px]',
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const translateClass =
    side === 'left'
      ? isOpen
        ? 'translate-x-0'
        : '-translate-x-full'
      : isOpen
        ? 'translate-x-0'
        : 'translate-x-full';

  const borderClass =
    side === 'left'
      ? 'left-0 border-r border-slate-200 dark:border-slate-800'
      : 'right-0 border-l border-slate-200 dark:border-slate-800';

  return (
    <>
      {/* Subtle click-away backdrop when drawer is slid open */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`absolute inset-0 z-20 bg-slate-950/20 dark:bg-black/40 transition-opacity duration-200 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        aria-label={title}
        aria-hidden={!isOpen}
        className={`absolute top-0 bottom-0 ${borderClass} ${widthClass} max-w-[92vw] z-30 bg-white dark:bg-[#152036] shadow-2xl flex flex-col overflow-hidden transition-transform duration-200 ease-out ${translateClass}`}
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2 shrink-0 bg-slate-50 dark:bg-[#10192D]">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C2A45] text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden flex flex-col p-3.5">{children}</div>
      </aside>
    </>
  );
};
