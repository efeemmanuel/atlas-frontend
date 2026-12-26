/** Support, the second part: what people often ask, each answer one tap away. */
'use client';
import { ChevronDown, CircleHelp } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { EmptyState, Panel, QuickFilters, SearchBox, TextLink, useUrlFilters } from '@/components/ui';
import { GUIDES, questionHas, Topic, TOPICS, useGuides } from '@/lib/guides';
import { Words } from './guide-parts';
import { ContactAtlas, SupportHead } from './support-tabs';

export function QuestionsPage() {
  const { questions } = useGuides();
  const F = useUrlFilters({ q: '', topic: '' });
  const { q, topic } = F.values;
  const open = useSearchParams().get('open');
  useEffect(() => { if (open) document.getElementById(open)?.scrollIntoView({ block: 'center' }); }, [open]);
  const found = questions.filter((x) => (!topic || x.topic === topic) && (!q || questionHas(x, q)));
  const topics = (Object.keys(TOPICS) as Topic[]).filter((t) => questions.some((x) => x.topic === t));
  return (
    <div className="max-w-3xl">
      <SupportHead at="questions" subtitle="What people often ask" />
      <div className="mb-4 flex"><SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder="Search the questions" /></div>
      <div className="-mx-3 mb-4"><QuickFilters value={topic} onChange={(v) => F.set({ topic: v })} items={[{ value: '', label: 'All' }, ...topics.map((t) => ({ value: t, label: TOPICS[t] }))]} /></div>
      {!found.length ? (
        <Panel><EmptyState icon={<CircleHelp />} title="Nobody asked that yet" action={<ContactAtlas about={q} variant="secondary" />}>Try another word, or ask us.</EmptyState></Panel>
      ) : topics.filter((t) => found.some((x) => x.topic === t)).map((t) => (
        <section key={t} className="mb-7">
          <h2 className="mb-3 text-lg font-semibold tracking-tight text-fg">{TOPICS[t]}</h2>
          <Panel pad={false}>
            <div className="divide-y divide-line">
              {found.filter((x) => x.topic === t).map((x) => {
                const guide = GUIDES.find((g) => g.slug === x.guide);
                return (
                  <details key={x.id} id={x.id} open={x.id === open || (!!q && found.length === 1) || undefined} className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-medium text-fg outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand [&::-webkit-details-marker]:hidden">{x.ask}<ChevronDown aria-hidden className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" /></summary>
                    <div className="px-5 pb-5 text-sm leading-relaxed text-muted"><p><Words>{x.answer}</Words></p>{guide && <p className="mt-3">Guide: <TextLink href={`/support/guides/${guide.slug}`}>{guide.title}</TextLink></p>}</div>
                  </details>
                );
              })}
            </div>
          </Panel>
        </section>
      ))}
      <Panel><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">Is your question not here? Ask us, and the answer comes here and by email.</p><ContactAtlas variant="secondary" size="sm" label="Ask Atlas’s team" /></div></Panel>
    </div>
  );
}
