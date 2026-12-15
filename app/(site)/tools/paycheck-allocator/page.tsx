import { calculatorMetadata } from '@/lib/calculators/registry';
import PaycheckAllocator from './components/PaycheckAllocator';

export const metadata = calculatorMetadata('paycheck');

export default function PaycheckAllocatorPage() {
  return <PaycheckAllocator />;
}
