/**
 * One guide, like the page of a film: a stage that plays the steps one by one, the steps written out below it, and what comes next beside it.
 * Once a guide has a film (`video`), the film is on the stage; the steps stay.
 */
'use client';
import { ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, ThumbsUp } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, EmptyState, PageHeader, Panel, useToast } from '@/components/ui';
import { Guide, GuideStep, minutes, TOPICS, useGuides, useProgress } from '@/lib/guides';
import { GuideArt } from './guide-art';
import { GuideRow, Words } from './guide-parts';
import { ContactAtlas } from './support-tabs';

const BACK = { href: '/support', label: 'Guides' };

export function GuidePage({ slug }: { slug: string }) {
  const router = useRouter();
  const toast = useToast();
  const { guides } = useGuides();
  const { at, set } = useProgress();
  const [now, setNow] = useState<number>();
  const g = guides.find((x) => x.slug === slug);
  if (!g) return <><PageHeader title="Guide" back={BACK} /><Panel><EmptyState icon={<BookOpen />} title="This guide isn't for you" action={<Button variant="secondary" onClick={() => router.push('/support')}>See all guides</Button>}>It doesn&apos;t exist, or it is about something your role or your business doesn&apos;t use.</EmptyState></Panel></>;

  const kept = at[slug], step = now ?? (typeof kept === 'number' && kept < g.steps.length ? kept : 0);
  const go = (n: number) => { setNow(n); if (kept !== 'done') set(slug, n); };
  const finish = () => { set(slug, 'done'); toast('Good. This one is done.'); };
  // The rest of its topic first, then what they did not do yet.
  const next = [...guides.slice(guides.indexOf(g) + 1), ...guides.slice(0, guides.indexOf(g))].sort((a, b) => Number(b.topic === g.topic) - Number(a.topic === g.topic) || Number(at[a.slug] === 'done') - Number(at[b.slug] === 'done')).slice(0, 6);
  return (
    <div>
      <PageHeader title={g.title} back={BACK} subtitle={<>{TOPICS[g.topic]} · {minutes(g)} min{kept === 'done' && <span className="text-ok"> · Done</span>}</>} actions={<Button icon={<ArrowRight className="h-4 w-4" />} onClick={() => router.push(g.go.href)}>{g.go.label}</Button>} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {g.video ? <video src={g.video} controls playsInline preload="metadata" className="aspect-video w-full rounded-panel bg-black" /> : <Stage guide={g} step={step} onStep={go} onDone={finish} done={kept === 'done'} />}
          <p className="text-[15px] text-fg">{g.about}</p>
          <Panel title="Step by step"><Written steps={g.steps} at={g.video ? -1 : step} onStep={g.video ? undefined : go} /></Panel>
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-fg">Did this help?</p>
              <span className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" icon={<ThumbsUp className="h-3.5 w-3.5" />} onClick={finish}>Yes, I can do it</Button><ContactAtlas variant="ghost" size="sm" label="No, ask support" about={`Guide: ${g.title}`} /></span>
            </div>
          </Panel>
        </div>
        <aside aria-label="Up next" className="min-w-0 space-y-4 lg:sticky lg:top-[calc(var(--top)+1rem)]">
          <h2 className="text-base font-semibold tracking-tight text-fg">Up next</h2>
          {next.map((x) => <GuideRow key={x.slug} guide={x} progress={at} />)}
        </aside>
      </div>
    </div>
  );
}

const PACE = 330; // milliseconds a word
/** Long enough to read it calmly. */
const shownFor = (s: GuideStep) => Math.max(4000, `${s.do} ${s.why ?? ''}`.split(/\s+/).length * PACE);

function Stage({ guide: g, step, onStep, onDone, done }: { guide: Guide; step: number; onStep: (n: number) => void; onDone: () => void; done: boolean }) {
  const [plays, setPlays] = useState(false);
  const x = g.steps[step], last = step === g.steps.length - 1;
  useEffect(() => {
    if (!plays) return;
    const t = setTimeout(() => (last ? setPlays(false) : onStep(step + 1)), shownFor(x));
    return () => clearTimeout(t);
  }, [plays, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const press = () => { if (last && !plays) onStep(0); setPlays(!plays); };
  const by = (n: number) => { setPlays(false); onStep(n); };
  return (
    <section aria-label={`${g.title}, step by step`} className="art-colours overflow-hidden rounded-panel border border-line bg-surface">
      <div className="bg-[var(--art-ground)]">
        <GuideArt drawing={g.drawing} className="mx-auto h-48 !w-auto max-w-full sm:h-72" />
        <div aria-live={plays ? 'off' : 'polite'} className="border-t border-line bg-surface p-4 sm:min-h-28 sm:p-5">
          <div key={step} className="rise flex gap-3 sm:gap-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-fg"><span className="sr-only">Step </span>{step + 1}</span>
            <div className="min-w-0"><p className="text-[15px] font-medium leading-snug text-fg sm:text-lg"><Words>{x.do}</Words></p>{x.why && <p className="mt-1 hidden text-sm text-muted sm:block"><Words>{x.why}</Words></p>}</div>
          </div>
        </div>
      </div>
      {/* One piece for each step, like the chapters of a film. */}
      <div className="flex gap-1 px-3 pt-3">
        {g.steps.map((s, i) => (
          <button key={i} type="button" aria-label={`Step ${i + 1}`} title={s.do.replace(/\*\*/g, '')} aria-current={i === step ? 'step' : undefined} onClick={() => by(i)} className="group flex h-5 flex-1 items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2 transition-all group-hover:h-2"><span key={`${i === step}-${plays}`} className={`block h-full bg-brand ${i === step && plays ? 'guide-fill' : ''}`} style={{ width: i <= step ? '100%' : 0, ...(i === step && plays && { animationDuration: `${shownFor(s)}ms` }) }} /></span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 px-2 pb-2">
        <Button variant="ghost" size="icon" aria-label={plays ? 'Pause' : last ? 'Play again' : 'Play the steps'} onClick={press}>{plays ? <Pause className="h-5 w-5" /> : last ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}</Button>
        <Button variant="ghost" size="icon" aria-label="Step back" disabled={!step} onClick={() => by(step - 1)}><ChevronLeft className="h-5 w-5" /></Button>
        <Button variant="ghost" size="icon" aria-label="Next step" disabled={last} onClick={() => by(step + 1)}><ChevronRight className="h-5 w-5" /></Button>
        <span className="ml-1 flex-1 text-sm tabular-nums text-muted">{step + 1} of {g.steps.length}</span>
        {last && !done && <Button size="sm" variant="secondary" icon={<Check className="h-3.5 w-3.5" />} onClick={onDone}>I did it</Button>}
      </div>
    </section>
  );
}

function Written({ steps, at, onStep }: { steps: GuideStep[]; at: number; onStep?: (n: number) => void }) {
  return (
    <ol className="-mx-3 space-y-1">
      {steps.map((x, i) => {
        const inside = <>
          <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i === at ? 'bg-brand text-brand-fg' : 'bg-surface-2 text-fg'}`}>{i + 1}</span>
          <span className="min-w-0 pt-0.5"><span className="block text-[15px] text-fg"><Words>{x.do}</Words></span>{x.why && <span className="mt-1 block text-sm text-muted"><Words>{x.why}</Words></span>}</span>
        </>;
        const look = 'flex w-full gap-3 rounded-ctl px-3 py-2.5 text-left';
        return <li key={i}>{onStep ? <button type="button" onClick={() => onStep(i)} aria-current={i === at ? 'step' : undefined} className={`${look} outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand ${i === at ? 'bg-brand-soft' : ''}`}>{inside}</button> : <div className={look}>{inside}</div>}</li>;
      })}
    </ol>
  );
}
