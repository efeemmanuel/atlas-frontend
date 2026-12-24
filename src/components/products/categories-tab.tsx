/** Categories, each with its sub-categories under it. One no longer wanted is switched off, not deleted. */
'use client';
import { Badge, DataTable, EmptyState, FormDialog, Input, ListSelect, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { TreeCategory } from './categories';

export function CategoriesTab({ categories, onOpen }: { categories: TreeCategory[] | undefined; onOpen: (c: TreeCategory) => void }) {
  const s = useSession();
  return (
    <DataTable
      rows={categories}
      loading={!categories}
      rowKey={(c) => c.id}
      onRowClick={s.can('products.setup') ? onOpen : undefined}
      columns={[
        { key: 'name', header: 'Category', cell: (c) => <span className={c.depth ? 'block' : 'block font-medium'} style={{ paddingLeft: Math.min(c.depth, 5) * 20 }}>{c.depth > 0 && <span aria-hidden className="mr-2 text-muted">└</span>}{c.name}{c.depth > 0 && <span className="sr-only">, in {c.path}</span>}</span> },
        { key: 'status', header: 'Status', cell: (c) => <Badge status={c.isActive ? 'active' : 'inactive'} /> },
      ]}
      empty={<EmptyState title="No categories yet">{s.can('products.setup') ? 'Add one, such as Drinks or Noodles, to group your products.' : 'Categories appear here once someone adds them.'}</EmptyState>}
    />
  );
}

export function CategoryForm({ category: c, categories, onClose, onDone }: { category: TreeCategory | null; categories: TreeCategory[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind } = useForm({ name: c?.name ?? '', parentId: c?.parentId ?? '', isActive: c?.isActive ?? true });
  // Not itself, nor anything inside it.
  const parents = categories.filter((x) => x.id === c?.parentId || (x.isActive && (!c || (x.id !== c.id && !x.above.includes(c.id)))));
  const save = () =>
    run(async () => {
      const body = { name: f.name, parentId: f.parentId || null, ...(c && { isActive: f.isActive }) };
      await api(c ? `/product-categories/${c.id}` : '/product-categories', { method: c ? 'PATCH' : 'POST', body });
      toast(c ? `${f.name} saved.` : `${f.name} added.`);
      onDone();
    });
  return (
    <FormDialog title={c ? `Edit ${c.name}` : 'Add a category'} submitLabel={c ? 'Save' : 'Add category'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label="Name" required maxLength={100} {...bind('name')} />
      {parents.length > 0 && <ListSelect label="Inside" none="Nothing, it stands alone" options={parents.map((x) => ({ id: x.id, label: x.path }))} value={f.parentId} onChange={(parentId) => set({ parentId })} />}
      {c && <Switch label="In use" help="When off, products already in it stay there, but it can't be chosen for others." checked={f.isActive} onChange={(isActive) => set({ isActive })} />}
    </FormDialog>
  );
}
