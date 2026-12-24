/** Who may set what products sell for: it takes seeing prices too. */
import { useSession } from '@/lib/session';

export function useCanSetPrices() {
  const s = useSession();
  return s.can('products.prices') && s.can('private.prices');
}
/** And what they cost. */
export function useCanSetCosts() {
  const s = useSession();
  return s.can('products.prices') && s.can('private.costs');
}
