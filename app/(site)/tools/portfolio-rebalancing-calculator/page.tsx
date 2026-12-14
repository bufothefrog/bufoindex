import { calculatorMetadata } from '@/lib/calculators/registry';
import Rebalancer from './components/Rebalancer';

export const metadata = calculatorMetadata('portfolio');

export default function PortfolioRebalancingCalculatorPage() {
  return <Rebalancer />;
}
