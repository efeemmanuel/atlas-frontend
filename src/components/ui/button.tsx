/**
 * Button: one look per role, used everywhere.
 *   primary   the main action on a screen (one per area)
 *   secondary other actions
 *   ghost     low-key actions in toolbars and menus
 *   danger    destructive actions (always confirmed in a dialog first)
 */
'use client';
import { Loader2 } from 'lucide-react';
import { AnchorHTMLAttributes, ButtonHTMLAttributes, forwardRef, ReactNode, useSyncExternalStore } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg' | 'icon';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-brand-fg hover:brightness-110 active:brightness-95',
  secondary: 'border border-edge bg-surface text-fg hover:bg-surface-2',
  ghost: 'text-fg hover:bg-surface-2',
  danger: 'bg-bad text-white hover:brightness-110',
};
const SIZE: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
  icon: 'h-9 w-9 justify-center',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  busy?: boolean;
  icon?: ReactNode;
}

const LOOK = 'inline-flex shrink-0 whitespace-nowrap items-center justify-center rounded-ctl font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-bg';

/** Looks like a button, but goes somewhere else: a call, a map. */
export function LinkButton({ variant = 'secondary', size = 'md', icon, className = '', children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & Pick<ButtonProps, 'variant' | 'size' | 'icon'>) {
  return <a {...rest} className={`${LOOK} ${VARIANT[variant]} ${SIZE[size]} ${className}`}>{icon}{children}</a>;
}

const never = () => () => {};
/**
 * False only while the page's own code is still on its way (a slow network). A form sent then goes out as the browser does it by itself:
 * what was typed, the password too, ends up in the address. So nothing can be sent before Atlas is there to send it.
 */
const useLoaded = () => useSyncExternalStore(never, () => true, () => false);

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', busy, icon, className = '', children, type = 'button', ...rest }, ref) {
  const loaded = useLoaded();
  return (
    <button
      ref={ref}
      type={type}
      {...rest}
      disabled={busy || rest.disabled || (type === 'submit' && !loaded)}
      aria-busy={busy || undefined}
      className={`${LOOK} disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT[variant]} ${SIZE[size]} ${className}`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {size !== 'icon' && children}
      {size === 'icon' && !busy && !icon && children}
    </button>
  );
});
