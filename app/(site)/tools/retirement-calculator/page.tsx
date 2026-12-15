import { calculatorMetadata } from '@/lib/calculators/registry';
import RetirementPlanner from './components/RetirementPlanner';

export const metadata = calculatorMetadata('retirement');

export default function RetirementCalculatorPage() {
  return <RetirementPlanner />;
}
