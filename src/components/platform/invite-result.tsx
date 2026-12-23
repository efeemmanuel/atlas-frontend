/** After inviting a business's admin: if the email couldn't go out, the link to give them another way. */
'use client';
import { useState } from 'react';
import { Button, Dialog, Input, Notice } from '@/components/ui';

export interface Invited { fullName: string; email: string; emailSent: boolean; link?: string }

export function InviteLink({ invited, onDone }: { invited: Invited; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog open onClose={onDone} title="The email didn't go out" footer={<><Button variant="secondary" onClick={onDone}>Done</Button><Button onClick={() => navigator.clipboard.writeText(invited.link ?? '').then(() => setCopied(true), () => null)}>{copied ? 'Copied' : 'Copy link'}</Button></>}>
      <div className="space-y-4">
        <Notice tone="warn">Send this link to {invited.fullName} yourself. It works once, for 7 days, and isn&apos;t shown again.</Notice>
        <Input label="Invitation link" readOnly value={invited.link ?? ''} onFocus={(e) => e.target.select()} />
      </div>
    </Dialog>
  );
}
