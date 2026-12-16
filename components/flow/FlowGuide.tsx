import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FlowNextProps {
  onClick: () => void;
  /** The button's words (default "Next"). */
  children?: React.ReactNode;
}

/** A guided step's Next: the primary button at the step's bottom right; it reveals the next stage. */
export function FlowNext({ onClick, children = 'Next' }: FlowNextProps) {
  return (
    <div className="mt-4 flex justify-end">
      <Button type="button" onClick={onClick}>
        {children}
      </Button>
    </div>
  );
}

export interface FlowAddProps {
  /** The stage it opens, e.g. "Year by year"; the button reads "+ Year by year". */
  name: string;
  onClick: () => void;
  /** Just revealed: it fades and slides in with the stage above it. */
  appear?: boolean;
}

/** The one "+ name" button under the last open stage of a guided flow: a list item of the Flow. */
export function FlowAdd({ name, onClick, appear = false }: FlowAddProps) {
  return (
    <li className={cn('pt-0.5', appear && 'panel-open')}>
      <Button type="button" onClick={onClick}>
        + {name}
      </Button>
    </li>
  );
}
