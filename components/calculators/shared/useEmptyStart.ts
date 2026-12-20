'use client';

import { useCallback, useEffect, useState } from 'react';
import { accountsAnswered, emptyAccountsWrites, type EmptyAccountsOptions } from '@/lib/calculators/emptyStart';
import { makeGet } from '@/lib/fields/paths';
import { withDerivedValues } from '@/lib/profile/derived';
import { useProfileStore } from '@/lib/store/profileStore';
import type { Guide } from './useGuide';

export interface EmptyStart {
  /** The stage asks for the accounts one by one: the add chips and "No more accounts", and no Next yet. */
  asking: boolean;
  /** "No more accounts": the chips fold away and Next shows. */
  finish: () => void;
}

const profileGet = () => makeGet(withDerivedValues(useProfileStore.getState().profile));

/**
 * A guided page's "What you have" for a visitor on their first pass: one
 * who has not passed the stage yet and has never answered an account
 * question on any page. Entering the stage clears the example accounts from
 * the shared profile (emptyAccountsWrites), so from then on every page shows
 * the visitor's own; the stage then asks for them one by one. Anyone else
 * keeps their accounts and sees the stage as it always was.
 */
export function useEmptyStart(
  guide: Pick<Guide, 'reached' | 'settled'>,
  stage: number,
  options: EmptyAccountsOptions = {}
): EmptyStart {
  const { reached, settled } = guide;
  const { keepMonthlySaving = false } = options;
  // Decided once per visit, from the state the visitor arrived with.
  const [firstPass, setFirstPass] = useState<boolean | null>(null);
  const [finished, setFinished] = useState(false);
  if (firstPass === null && settled) setFirstPass(reached <= stage && !accountsAnswered(profileGet()));
  const entered = firstPass === true && reached === stage;

  useEffect(() => {
    if (!entered) return;
    const get = profileGet();
    if (!accountsAnswered(get)) useProfileStore.getState().setValues(emptyAccountsWrites(get, { keepMonthlySaving }));
  }, [entered, keepMonthlySaving]);

  const finish = useCallback(() => setFinished(true), []);
  return { asking: entered && !finished, finish };
}
