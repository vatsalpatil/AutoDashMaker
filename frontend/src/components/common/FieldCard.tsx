import type { ReactNode } from 'react';
import { Card } from '@/components/ui/kit';

export interface CardField { label: string; value: ReactNode }

/** A table row as a card (the Grid view): first field is the title, "Actions" (or unlabelled) fields sit at the bottom. */
export function FieldCard({ fields, onClick }: { fields: CardField[]; onClick?: () => void }) {
  const isAction = (f: CardField) => f.label === '' || f.label === 'Actions';
  const [title, ...rest] = fields.filter((f) => !isAction(f) && f.value !== '');
  const actions = fields.filter(isAction);
  return (
    <div onClick={onClick} className={onClick ? 'h-full cursor-pointer' : 'h-full'}>
      <Card padding={3}>
        <div className="flex flex-col gap-2 text-sm">
          <div className="min-w-0 font-semibold break-words">{title?.value}</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {rest.map((f) => (
              <div key={f.label} className="contents">
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="min-w-0 text-right break-words">{f.value}</dd>
              </div>
            ))}
          </dl>
          {actions.map((f, i) => <div key={i} className="flex flex-wrap justify-end gap-2">{f.value}</div>)}
        </div>
      </Card>
    </div>
  );
}
