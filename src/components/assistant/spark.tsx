/** The sign of Ask Atlas, the same everywhere. */
import { Sparkles } from 'lucide-react';

export function Spark({ size = 'md', busy }: { size?: 'sm' | 'md'; busy?: boolean }) {
  return <span aria-hidden className={`ai-spark flex shrink-0 items-center justify-center rounded-ctl text-brand-fg ${size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'}`}><Sparkles className={`${size === 'sm' ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]'} ${busy ? 'animate-pulse' : ''}`} /></span>;
}
