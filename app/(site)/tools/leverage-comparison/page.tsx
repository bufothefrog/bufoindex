import { calculatorMetadata } from '@/lib/calculators/registry';
import LeveragePlanner from './components/LeveragePlanner';

export const metadata = calculatorMetadata('leverage');

export default function LeverageComparisonPage() {
  return <LeveragePlanner />;
}
