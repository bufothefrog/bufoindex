'use client';

import React, { useId, useState } from 'react';
import { Chip, SettingChips, TextButton } from '@/components/flow';
import { PercentRow } from '@/components/fields/FlowFields';
import { MARKET_GROUPS, MARKET_PATHS, dollarsChipLabel, marketDefaultWrites, type MarketGroup } from '@/lib/calculators/leverage/pageText';
import type { Get, Write } from '@/lib/fields/types';
import { useProfileStore } from '@/lib/store/profileStore';
import type { DollarDisplayMode } from '@/lib/utils/displayDollars';

export interface SettingsProps {
  get: Get;
  write: (writes: Write[]) => void;
  dollarMode: DollarDisplayMode;
  onDollarMode: (mode: DollarDisplayMode) => void;
}

/** The rates go back to the default profile's and stop counting as answered. */
function restoreDefaults() {
  useProfileStore.getState().setValues(marketDefaultWrites(), { unprovide: MARKET_PATHS });
}

/** The five rates in two groups (Market, Fees), so no more than three sliders show at a time. */
function Assumptions({ get, write }: Pick<SettingsProps, 'get' | 'write'>) {
  const [groupId, setGroupId] = useState<MarketGroup['id']>('market');
  const group = MARKET_GROUPS.find((g) => g.id === groupId) ?? MARKET_GROUPS[0];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Rates" className="flex flex-wrap gap-1.5">
          {MARKET_GROUPS.map((g) => (
            <Chip key={g.id} pressed={g.id === groupId} filled={g.id === groupId} onClick={() => setGroupId(g.id)}>
              {g.label}
            </Chip>
          ))}
        </div>
        <TextButton onClick={restoreDefaults} className="-mr-1">
          Restore defaults
        </TextButton>
      </div>
      <div>
        {group.rows.map((row) => (
          <PercentRow key={row.spec.path} spec={row.spec} name={`rate-${row.spec.path}`} label={row.label} get={get} write={write} />
        ))}
      </div>
    </>
  );
}

/** The setting chips under the title: the assumptions, and the dollars chip, which switches today's and future dollars (a display preference only). */
export default function Settings({ get, write, dollarMode, onDollarMode }: SettingsProps) {
  const dollarsHint = useId();
  return (
    <SettingChips
      panels={[{ id: 'assumptions', chip: 'Assumptions', name: 'Assumptions', content: () => <Assumptions get={get} write={write} /> }]}
      after={
        <>
          <Chip aria-describedby={dollarsHint} onClick={() => onDollarMode(dollarMode === 'today' ? 'nominal' : 'today')}>
            {dollarsChipLabel(dollarMode)}
          </Chip>
          <span id={dollarsHint} className="sr-only">
            {dollarMode === 'today' ? 'Switches the page to future dollars' : "Switches the page to today's dollars"}
          </span>
        </>
      }
    />
  );
}
