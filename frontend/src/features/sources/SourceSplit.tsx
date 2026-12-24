import type { CSSProperties, ReactNode } from 'react';
import { ResizeHandle, useResizableWidth } from '@/components/common/ResizeHandle';
import { cn } from '@/lib/utils';

/**
 * Source list | form, with a draggable divider on large screens (width remembered; double-click resets). Both sides
 * scroll on their own and use the height of the window. Below `lg` only one side shows: the form once one is picked.
 */
export function SourceSplit({ list, picked, children }: { list: ReactNode; picked: boolean; children: ReactNode }) {
  const { width, handleProps } = useResizableWidth({ key: 'sources.listWidth', initial: 320, min: 240, max: 560, edge: 'right' });
  return (
    <div className="flex min-w-0 items-stretch lg:h-[max(30rem,calc(100svh-17rem))]" style={{ '--list-w': `${width}px` } as CSSProperties}>
      <div className={cn('min-h-0 w-full shrink-0 lg:w-[min(var(--list-w),45%)] lg:border-r lg:pr-3', picked && 'hidden lg:block')}>{list}</div>
      <div className="hidden lg:flex"><ResizeHandle {...handleProps} label="Resize the source list" /></div>
      <div className={cn('@container min-w-0 flex-1 lg:overflow-y-auto lg:pl-4', !picked && 'hidden lg:block')}>{children}</div>
    </div>
  );
}
