/** What products are sorted into (categories) and counted in (units). */
'use client';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { inTreeOrder, TreeCategory } from '@/components/products/categories';
import { CategoriesTab, CategoryForm } from '@/components/products/categories-tab';
import { Unit, UnitForm, UnitsTab } from '@/components/products/units-tab';
import { Button, Notice, PageHeader, Panel, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function ProductSetupPage() {
  const s = useSession();
  const [tab, setTab] = useState<'categories' | 'units'>('categories');
  const [categories, setCategories] = useState<TreeCategory[]>();
  const [units, setUnits] = useState<Unit[]>();
  const [error, setError] = useState('');
  const [category, setCategory] = useState<TreeCategory | 'new' | null>(null);
  const [unit, setUnit] = useState<Unit | 'new' | null>(null);
  const load = useCallback(
    () =>
      Promise.all([api('/product-categories'), api('/units')]).then(
        ([c, u]) => {
          setCategories(inTreeOrder(c));
          setUnits(u);
          setError('');
        },
        (e) => setError(e.message),
      ),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  const close = () => {
    setCategory(null);
    setUnit(null);
  };
  const done = () => {
    close();
    load();
  };
  const ready = !!categories && !!units;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Categories & units"
        subtitle="How your products are sorted and counted"
        actions={s.can('products.create') && <Button disabled={!ready} icon={<Plus className="h-4 w-4" />} onClick={() => (tab === 'units' ? setUnit('new') : setCategory('new'))}>{tab === 'units' ? 'Add unit' : 'Add category'}</Button>}
      />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <Panel pad={false}>
        <div className="border-b border-line px-4 pt-2"><Tabs value={tab} onChange={setTab} items={[{ value: 'categories', label: 'Categories' }, { value: 'units', label: 'Units' }]} /></div>
        {(ready || !error) && (tab === 'units' ? <UnitsTab units={units} onOpen={setUnit} onChanged={load} /> : <CategoriesTab categories={categories} onOpen={setCategory} />)}
      </Panel>
      {category && categories && <CategoryForm category={category === 'new' ? null : category} categories={categories} onClose={close} onDone={done} />}
      {unit && <UnitForm unit={unit === 'new' ? null : unit} onClose={close} onDone={done} />}
    </div>
  );
}
