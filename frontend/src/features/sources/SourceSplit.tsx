import type { CSSProperties, ReactNode } from 'react';
import { ResizeHandle, useResizableWidth } from '@/components/common/ResizeHandle';
import { cn } from '@/lib/utils';

/**
 * Source list | form. Two draggable dividers on large screens, both remembered (double-click resets): between the two
 * sides (width), and under them (height of the whole panel); each side scrolls on its own. Below `lg` only one side
 * shows, at its natural height: the form once a source is picked.
 */
export function SourceSplit({ list, picked, children }: { list: ReactNode; picked: boolean; children: ReactNode }) {
  const { width, handleProps } = useResizableWidth({ key: 'sources.listWidth', initial: 320, min: 240, max: 560, edge: 'right' });
  const tall = useResizableWidth({ key: 'sources.panelHeight', initial: 580, min: 260, max: 1200, edge: 'right', axis: 'y' });
  return (
    <div className="flex min-w-0 flex-col">
    <div className="flex min-w-0 items-stretch lg:h-[var(--panel-h)]" style={{ '--list-w': `${width}px`, '--panel-h': `${tall.width}px` } as CSSProperties}>
      <div className={cn('relative w-full shrink-0 lg:w-[min(var(--list-w),45%)] lg:border-r', picked && 'hidden lg:block')}>
        {/* taken out of the flow on large screens, so the long list never makes the panel taller than the form */}
        <div className="lg:absolute lg:inset-0 lg:pr-3">{list}</div>
      </div>
      <div className="hidden lg:flex"><ResizeHandle {...handleProps} label="Resize the source list" /></div>
      <div className={cn('@container min-w-0 flex-1 lg:overflow-y-auto lg:pl-4', !picked && 'hidden lg:block')}>{children}</div>
    </div>
    <div className="hidden pt-3 lg:block"><ResizeHandle {...tall.handleProps} vertical label="Resize the panel height" /></div>
    </div>
  );
}
