import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/segmented-control';
import { StatGrid } from '@/components/ui/results';
import { StatusAlert } from '@/components/calculators/shared/StatusAlert';
import { paycheckHeadline } from '@/lib/calculators/paycheck/headline';
import {
  AUTOMATION_TIERS,
  IMPLEMENTATION_TIPS,
  payrollSetup,
  setupLineText,
  setupText,
  type AutomationTier,
} from '@/lib/calculators/paycheck/payrollSetup';
import { PAY_FREQUENCY_META } from '@/lib/constants/frequency';
import { TONE_BORDER, TONE_SURFACE, TONE_TEXT } from '@/lib/design-system/tone';
import { AllocationResult, PaycheckProfile } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  Building2,
  Copy,
  CheckCircle,
  Info,
  Zap,
  Settings,
  Target
} from 'lucide-react';

export interface PayrollSetupGuideProps {
  profile: PaycheckProfile;
  result: AllocationResult;
}

const TIER_ICONS: Record<AutomationTier, SegmentedControlOption<AutomationTier>['icon']> = {
  basic: Settings,
  intermediate: Target,
  advanced: Zap,
};

const TIER_OPTIONS: readonly SegmentedControlOption<AutomationTier>[] = AUTOMATION_TIERS.map((tier) => ({
  ...tier,
  icon: TIER_ICONS[tier.value],
}));

const BULLET = '\u2022';

export const PayrollSetupGuide = React.memo(function PayrollSetupGuide({ profile, result }: PayrollSetupGuideProps) {
  const [selectedTier, setSelectedTier] = useState<AutomationTier>('intermediate');
  const [copiedInstructions, setCopiedInstructions] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const frequency = PAY_FREQUENCY_META[profile.income.frequency];
  const instructions = payrollSetup(selectedTier, result, profile);
  const setupLines = instructions.setup.map((line) => setupLineText(line, BULLET));

  const copyInstructions = async () => {
    const text = setupText(instructions, BULLET);

    try {
      await navigator.clipboard.writeText(text);
      setCopiedInstructions(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopiedInstructions(false), 2000);
    } catch (error) {
      console.error('Failed to copy instructions:', error);
    }
  };

  return (
    <Card className={cn(TONE_BORDER.positive, TONE_SURFACE.positive)}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Building2 className={cn('w-5 h-5', TONE_TEXT.positive)} aria-hidden="true" />
          <span>Payroll Configuration Guide</span>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Configure your {frequency.phrase} payroll to automate your optimized allocation
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Paycheck Summary */}
        <div className="p-4 bg-card rounded-lg border border-border">
          <h4 className="font-medium text-foreground mb-3">Your {frequency.label} Paycheck Flow</h4>
          <StatGrid stats={paycheckHeadline(result, profile)} columns={1} className="sm:grid-cols-3" />
        </div>

        {/* Automation Tier Selection */}
        <div className="space-y-3">
          <h4 className="font-medium text-foreground">Choose Your Automation Level</h4>
          <SegmentedControl
            label="Automation level"
            hideLabel
            appearance="cards"
            options={TIER_OPTIONS}
            value={selectedTier}
            onChange={setSelectedTier}
          />
        </div>

        {/* Selected Instructions */}
        <section className="space-y-4" aria-label={`${selectedTier} setup instructions`}>
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-foreground">{instructions.title}</h4>
            <Button
              onClick={copyInstructions}
              variant="outline"
              size="sm"
              className="flex items-center space-x-2"
              aria-label="Copy setup instructions"
            >
              {copiedInstructions ? (
                <>
                  <CheckCircle className={cn('w-4 h-4', TONE_TEXT.positive)} aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy Instructions</span>
                </>
              )}
            </Button>
          </div>

          <p className="text-sm text-muted-foreground">{instructions.description}</p>

          <div className="p-4 bg-card rounded-lg border border-border">
            <div className="space-y-2">
              {setupLines.map((line, index) => (
                <div
                  key={index}
                  className={cn('text-sm', line === '' ? 'py-1' : 'text-foreground', line.startsWith(BULLET) && 'ml-4')}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>

          {/* Pros/Cons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h5 className={cn('text-sm font-medium', TONE_TEXT.positive)}>Pros:</h5>
              <ul className="space-y-1">
                {instructions.pros.map((pro) => (
                  <li key={pro} className={cn('text-xs flex items-center space-x-2', TONE_TEXT.positive)}>
                    <CheckCircle className="w-3 h-3" aria-hidden="true" />
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <h5 className={cn('text-sm font-medium', TONE_TEXT.caution)}>Cons:</h5>
              <ul className="space-y-1">
                {instructions.cons.map((con) => (
                  <li key={con} className={cn('text-xs flex items-center space-x-2', TONE_TEXT.caution)}>
                    <Info className="w-3 h-3" aria-hidden="true" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Implementation Tips */}
        <StatusAlert tone="info" appearance="tinted" title="Implementation Tips:">
          <ul className="space-y-1 text-xs">
            {IMPLEMENTATION_TIPS.map((tip) => (
              <li key={tip}>{`${BULLET} ${tip}`}</li>
            ))}
          </ul>
        </StatusAlert>
      </CardContent>
    </Card>
  );
});

export default PayrollSetupGuide;
