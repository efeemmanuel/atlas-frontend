/** "How do I do this?" in the top bar: the guides about the screen somebody is on, and the way to the rest. */
'use client';
import { BookOpen, CircleHelp, LifeBuoy, MessagesSquare } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Menu, MenuItem } from '@/components/ui';
import { useGuides } from '@/lib/guides';

export function HelpMenu({ path }: { path: string }) {
  const router = useRouter();
  const { guides } = useGuides();
  // The closest screen first: /today/cash before /today.
  const near = guides.flatMap((g) => { const n = Math.max(0, ...g.on.filter((o) => path === o || path.startsWith(`${o}/`)).map((o) => o.length)); return n ? [{ g, n }] : []; });
  const most = Math.max(0, ...near.map((x) => x.n)), here = near.filter((x) => x.n === most).slice(0, 5);
  return (
    <div className="max-sm:hidden">
      <Menu wide trigger={() => <button type="button" aria-label="How do I do this?" className="flex h-10 w-10 items-center justify-center rounded-full text-muted outline-none transition hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><CircleHelp className="h-5 w-5" /></button>}>
        {here.length > 0 && <>
          <p className="px-3 pb-1 pt-2 text-xs text-muted">On this screen</p>
          {here.map(({ g }) => <MenuItem key={g.slug} icon={<BookOpen />} onClick={() => router.push(`/support/guides/${g.slug}`)}>{g.title}</MenuItem>)}
          <div className="my-1 h-px bg-line" />
        </>}
        <MenuItem icon={<LifeBuoy />} onClick={() => router.push('/support')}>All guides</MenuItem>
        <MenuItem icon={<MessagesSquare />} onClick={() => router.push('/support/questions')}>Questions people ask</MenuItem>
      </Menu>
    </div>
  );
}
