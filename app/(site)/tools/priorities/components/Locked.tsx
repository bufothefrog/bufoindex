import type { Route } from 'next';
import React from 'react';
import { PillLink } from '@/components/flow';

export interface LockedProps {
  /** Where the rows behind this answer are edited. */
  href: Route;
  /** "Edit 401(k) accounts in Retirement". */
  label: string;
}

/** The action beside a slider this page cannot write: several accounts or debts hold it. */
export default function Locked({ href, label }: LockedProps) {
  return (
    <PillLink href={href} aria-label={label} className="ml-2 whitespace-nowrap">
      Edit
    </PillLink>
  );
}
