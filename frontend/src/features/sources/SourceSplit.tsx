import type { CSSProperties, ReactNode } from 'react';
import { ResizeHandle, useResizableWidth } from '@/components/common/ResizeHandle';
import { cn } from '@/lib/utils';

/**
 * Source list | form, with a draggable divider on large screens (width remembered; double-click resets). The form sets
 * the height (never below 26rem) and the list scrolls inside it. Below `lg` only one side shows: the form once picked.
 */
export function SourceSplit({ list, picked, children }: { list: ReactNode; picked: boolean; children: ReactNode }) {
  const { width, handleProps } = useResizableWidth({ key: 'sources.listWidth', initial: 320, min: 240, max: 560, edge: 'right' });
  return (
    <div className="flex min-w-0 items-stretch lg:min-h-[26rem]" style={{ '--list-w': `${width}px` } as CSSProperties}>
      <div className={cn('relative w-full shrink-0 lg:w-[min(var(--list-w),45%)] lg:border-r', picked && 'hidden lg:block')}>
        {/* taken out of the flow on large screens, so the long list never makes the panel taller than the form */}
        <div className="lg:absolute lg:inset-0 lg:pr-3">{list}</div>
      </div>
      <div className="hidden lg:flex"><ResizeHandle {...handleProps} label="Resize the source list" /></div>
      <div className={cn('@container min-w-0 flex-1 lg:pl-4', !picked && 'hidden lg:block')}>{children}</div>
    </div>
  );
}
