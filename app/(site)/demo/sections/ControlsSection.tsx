'use client';

import React, { useState } from 'react';
import { Heart, Loader2, Settings, Sliders, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/inputs';
import { TickerCombobox } from '@/components/ui/inputs/TickerCombobox';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import { DemoBlock, DemoEntry, DemoSection } from './DemoBlock';

const TICKERS = [
  { id: 'vti', ticker: 'VTI', price: 250 },
  { id: 'vxus', ticker: 'VXUS', price: 60 },
  { id: 'bnd', ticker: 'BND', price: 75 },
];

export interface ControlsSectionProps {
  /** Keeps control names and ids unique when the gallery renders twice (light and dark). */
  idPrefix: string;
}

export function ControlsSection({ idPrefix }: ControlsSectionProps) {
  const [number, setNumber] = useState(42);
  const [filing, setFiling] = useState('single');
  const [ticker, setTicker] = useState('VTI');

  return (
    <DemoSection title="Controls" intro="Buttons and the input boxes the calculator steps use.">
      <DemoBlock title="Buttons" icon={Settings}>
        <DemoEntry name="Variants">
          <div className="flex flex-wrap gap-3">
            <Button variant="default">Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
          </div>
        </DemoEntry>
        <DemoEntry name="Sizes">
          <div className="flex flex-wrap items-end gap-3">
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" aria-label="Favorite">
              <Heart className="h-4 w-4" />
            </Button>
          </div>
        </DemoEntry>
        <DemoEntry name="States">
          <div className="flex flex-wrap gap-3">
            <Button>Normal</Button>
            <Button disabled>Disabled</Button>
            <Button disabled>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading
            </Button>
            <Button>
              <Star className="mr-2 h-4 w-4" />
              With icon
            </Button>
          </div>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="Input primitives" icon={Sliders}>
        <p className="text-sm text-muted-foreground">
          The boxes the calculator steps use outside a slider row.
        </p>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <NumberInput
            name={`${idPrefix}-number`}
            label="NumberInput"
            value={number}
            onChange={setNumber}
            min={0}
            max={100}
            suffix=" years"
            help="Word units sit beside the box and join its description."
          />
          <SelectInput
            name={`${idPrefix}-filing`}
            label="SelectInput"
            value={filing}
            onChange={setFiling}
            options={[
              { value: 'single', label: 'Single' },
              { value: 'marriedJoint', label: 'Married filing jointly' },
              { value: 'marriedSeparate', label: 'Married filing separately' },
              { value: 'headOfHousehold', label: 'Head of household' },
            ]}
          />
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor={`${idPrefix}-ticker`}>
              TickerCombobox
            </label>
            <TickerCombobox
              id={`${idPrefix}-ticker`}
              value={ticker}
              options={TICKERS}
              onSelectExisting={(id) => setTicker(TICKERS.find((t) => t.id === id)?.ticker ?? '')}
              onCommitNewTicker={setTicker}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor={`${idPrefix}-text`}>
              Input (plain text)
            </label>
            <Input id={`${idPrefix}-text`} placeholder="Brokerage" />
          </div>
        </div>
      </DemoBlock>
    </DemoSection>
  );
}

export default ControlsSection;
