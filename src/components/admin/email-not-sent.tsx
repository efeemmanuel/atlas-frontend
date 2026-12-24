/** The invitation is saved, but its email didn't go out: say so plainly and what to do. */
'use client';
import { Button, Dialog, Notice } from '@/components/ui';

export function EmailNotSent({ name, onDone }: { name: string; onDone: () => void }) {
  return (
    <Dialog open onClose={onDone} title="The email wasn't sent" footer={<Button variant="secondary" onClick={onDone}>Close</Button>}>
      <Notice tone="warn">The invitation for {name} is saved, but Atlas couldn&apos;t send the email, so they don&apos;t have the link yet.</Notice>
      <p className="text-sm text-muted">Ask whoever manages integrations to check that email is set up. Then choose Resend next to the invitation. Or add them again with a temporary password you give them yourself.</p>
    </Dialog>
  );
}
