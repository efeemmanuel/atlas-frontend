/** Support, the first part: every guide as a card, by topic, with a search over all of them. */
'use client';
import { BookOpen } from 'lucide-react';
import Link from 'next/link';
import { EmptyState, Panel, QuickFilters, SearchBox, TextLink, useUrlFilters } from '@/components/ui';
import { Guide, guideHas, questionHas, Topic, TOPICS, useGuides, useProgress } from '@/lib/guides';
import { GuideCard } from './guide-parts';
import { ContactAtlas, SupportHead } from './support-tabs';

export function GuidesPage() {
  const { guides, questions } = useGuides();
  const { at } = useProgress();
  const F = useUrlFilters({ q: '', topic: '' });
  const { q, topic } = F.values;
  const found = guides.filter((g) => (!topic || g.topic === topic) && (!q || guideHas(g, q)));
  const asked = q ? questions.filter((x) => questionHas(x, q)).slice(0, 5) : [];
  const begun = guides.filter((g) => typeof at[g.slug] === 'number' && (at[g.slug] as number) > 0);
  const topics = (Object.keys(TOPICS) as Topic[]).filter((t) => guides.some((g) => g.topic === t));
  const done = guides.filter((g) => at[g.slug] === 'done').length;
  const grid = (list: Guide[]) => <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{list.map((g) => <GuideCard key={g.slug} guide={g} progress={at} />)}</div>;
  const row = (title: string, list: Guide[]) => !!list.length && <section key={title}><h2 className="mb-3 text-lg font-semibold tracking-tight text-fg">{title}</h2>{grid(list)}</section>;
  return (
    <div>
      <SupportHead at="guides" subtitle={`How to do things in Atlas, step by step${done ? `. You did ${done} of ${guides.length}` : ''}`} />
      <div className="mb-4 flex"><SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder="What do you want to do?" /></div>
      <div className="-mx-3 mb-6"><QuickFilters value={topic} onChange={(v) => F.set({ topic: v })} items={[{ value: '', label: 'All' }, ...topics.map((t) => ({ value: t, label: TOPICS[t] }))]} /></div>
      {!found.length && !asked.length ? (
        <Panel><EmptyState icon={<BookOpen />} title="No guide about that yet" action={<ContactAtlas about={q} variant="secondary" />}>Try another word, or ask us. We answer here and by email.</EmptyState></Panel>
      ) : (
        <div className="space-y-10">
          {!q && !topic && row('Continue', begun)}
          {q || topic ? !!found.length && grid(found) : topics.map((t) => row(TOPICS[t], guides.filter((g) => g.topic === t)))}
          {!!asked.length && (
            <Panel title="Questions about it"><ul className="space-y-2.5 text-sm">{asked.map((x) => <li key={x.id}><TextLink href={`/support/questions?open=${x.id}`}>{x.ask}</TextLink></li>)}</ul></Panel>
          )}
          {!q && <p className="text-sm text-muted">Didn&apos;t find it? <Link href="/support/questions" className="font-medium text-brand hover:underline">Look at the questions people ask</Link>.</p>}
        </div>
      )}
    </div>
  );
}
