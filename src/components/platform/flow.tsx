/** How a kind of business works, from the first step to the last. */
import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { Model } from './types';

export function Flow({ of }: { of: Model }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs font-medium text-fg">
      {of.flow.map((step, i) => <Fragment key={step}>{i > 0 && <ChevronRight aria-hidden className="h-3 w-3 text-muted" />}<span>{step}</span></Fragment>)}
    </p>
  );
}
