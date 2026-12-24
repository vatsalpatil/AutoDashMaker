import type { ReactNode } from 'react';

/**
 * Lays labelled fields (TextInput, SelectField, TextArea, FileField) out as a compact two-column table:
 * label on the left, control on the right, one hairline between rows. Stacks on small screens.
 */
export function FormRows({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y overflow-hidden rounded-xl border bg-card [&>div]:gap-1.5 [&>div]:px-3 [&>div]:py-1 sm:[&>div]:grid sm:[&>div]:grid-cols-[13rem_minmax(0,1fr)] sm:[&>div]:items-center sm:[&>div]:gap-x-3 [&_label]:text-xs [&_label]:leading-snug [&_label]:text-muted-foreground [&_input]:h-7 [&_input]:text-[13px]">
      {children}
    </div>
  );
}
