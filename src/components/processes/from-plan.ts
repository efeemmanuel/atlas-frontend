/** Work done for a plan: its form opens filled in, and what is saved joins the plan, so its steps move by themselves. */
'use client';
import { useSearchParams } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { ProductOption, toProduct } from '@/components/stock/pickers';
import { Option, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Goods, Plan, RecordType } from './types';

export interface PlanLine { key: number; product: ProductOption & { price?: number | null }; quantity: string }

/** `done`: which figure says how much of the goods this form still has to add. */
export function useFromPlan(done: 'made' | 'received' | 'left') {
  const s = useSession();
  const toast = useToast();
  const asked = useSearchParams().get('plan');
  const id = asked && s.moduleOn('plans') && s.can('processes.view') && s.can('processes.update') ? asked : null;
  const { data: plan, error } = useGet<Plan>(id ? `/process-runs/${id}` : null);
  const goods = (plan?.goods ?? []).filter((g): g is Goods & { productId: string; planned: number } => !!g.productId && !!g.planned && g.planned > (g[done] ?? 0));
  const products = useRecords<{ id: string; price?: number | null }>('/products', goods.map((g) => g.productId));
  const found = goods.every((g) => g.productId in products);
  const lines: PlanLine[] = goods.flatMap((g, i) => {
    const p = products[g.productId];
    return p ? [{ key: i + 1, product: { ...toProduct(p), price: p.price }, quantity: plan?.hasGoods ? '' : String(Math.round((g.planned - (g[done] ?? 0)) * 1000) / 1000) }] : [];
  });
  return {
    id,
    branchId: plan?.branchId,
    waiting: !!id && !error && (!plan || !found),
    lines: lines.length ? lines : undefined,
    place: (plan?.location ? { id: plan.location.id, label: plan.location.name ?? 'Planned warehouse' } : null) as Option | null,
    /** After saving. The record is safe whatever happens here, so a failure is only said. */
    join: async (recordType: RecordType, recordId: string) => {
      if (id) await api(`/process-runs/${id}/links`, { method: 'POST', body: { recordType, recordId } }).catch((e: Error) => toast(`Saved, but not added to the process: ${e.message}`));
    },
  };
}
