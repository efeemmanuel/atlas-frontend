import { useCanWriteReceipts } from '@/components/stock/pickers';
import { useSession } from '@/lib/session';
import type { DocumentKind } from './types';

/** The kinds of paper this user could save something from. */
export function useDocumentKinds(): DocumentKind[] {
  const s = useSession();
  const receipts = useCanWriteReceipts() && s.moduleOn('stock_records');
  const shipments = s.moduleOn('shipments') && s.can('shipments.view');
  return [
    ...(receipts ? ['receipt' as const] : []),
    ...(shipments && s.can('shipments.manage') ? ['waybill' as const] : []),
    ...(shipments && s.moduleOn('costs') && s.can('costs.record') ? ['cost' as const] : []),
  ];
}
