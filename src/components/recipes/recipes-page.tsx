/** Recipes: what each product is made of, those waiting for approval first. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, Toolbar, useUrlFilters } from '@/components/ui';
import { ago, num } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { RECIPE_TONES, RECIPE_WORDS, RecipeRow } from './types';

export function RecipesPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', status: '', limit: '20' }, 'recipes');
  const v = F.values;
  const list = useList<RecipeRow>('/recipes', { search: v.q, status: v.status }, Number(v.limit) || 20);
  const add = s.can('recipes.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/recipes/new')}>New recipe</Button>;
  return (
    <div>
      <PageHeader title="Recipes" subtitle="What each product is made of. Production takes these materials out of stock." actions={add} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search product or SKU" />} />
        <QuickFilters value={v.status} onChange={(status) => F.set({ status })} items={[{ value: '', label: 'Now' }, { value: 'waiting', label: 'Waiting for approval' }, { value: 'active', label: 'In use' }, { value: 'refused', label: 'Refused' }, { value: 'retired', label: 'No longer used' }]} />
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(r) => r.id} rowHref={(r) => `/recipes/${r.id}`}
          columns={[
            { key: 'product', header: 'Product', cell: (r) => <><span className="font-medium">{r.product}</span><span className="block text-xs text-muted">{r.sku}</span></> },
            { key: 'version', header: 'Version', cell: (r) => <>{r.version}<span className="block text-xs text-muted">{ago(r.createdAt)}{r.by && ` by ${r.by}`}</span></> },
            { key: 'materials', header: 'Materials', align: 'right', cell: (r) => num(r.materials) },
            { key: 'makes', header: 'One mix makes', align: 'right', cell: (r) => `${num(r.makes)} ${r.unitCode}` },
            { key: 'status', header: 'Status', cell: (r) => <Badge tone={RECIPE_TONES[r.status]}>{RECIPE_WORDS[r.status]}</Badge> },
          ]}
          empty={v.q || v.status
            ? <EmptyState title="No recipes match" action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Clear filters</Button>}>Try another search or filter.</EmptyState>
            : <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No recipes yet" action={add}>Write down what goes into a product. Atlas then takes the materials out of stock each time it is made, and shows when more was used than should be.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
    </div>
  );
}
