/** Upload a photo or PDF, and say what it is for. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useDocumentKinds } from '@/components/captures/access';
import { DocumentKind, DOCUMENTS } from '@/components/captures/types';
import { locationsUrl, toPlace } from '@/components/stock/pickers';
import { FilePicker, FormPage, Option, PageNotFound, SearchSelect, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function NewPaperworkRoute() {
  const router = useRouter();
  const kinds = useDocumentKinds();
  if (!kinds.length) return <PageNotFound />;
  return <ReadDocument key={router.bfcacheId} kinds={kinds} />;
}

const NEXT: Record<DocumentKind, string> = {
  receipt: 'Becomes a draft goods receipt. Stock moves only when someone posts it.',
  waybill: 'Records the transport company on the shipment.',
  cost: "Adds a cost to the shipment.",
};

function ReadDocument({ kinds }: { kinds: DocumentKind[] }) {
  const s = useSession();
  const router = useRouter();
  const { busy, error, setError, run } = useSave();
  const [kind, setKind] = useState(kinds[0]);
  const [target, setTarget] = useState<Option | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const read = () => {
    if (!file) return setError('Choose the document first.');
    run(async () => {
      const body = new FormData();
      body.append('kind', kind);
      body.append(kind === 'receipt' ? 'locationId' : 'shipmentId', target!.id);
      body.append('file', file);
      const c = await api<{ id: string }>('/document-captures', { method: 'POST', body });
      router.replace(`/ai-paperwork/${c.id}`);
    });
  };
  return (
    <FormPage back={{ href: '/ai-paperwork', label: 'AI paperwork' }} title="Read a document" submitLabel="Read it" onClose={() => router.replace('/ai-paperwork')} onSubmit={read} busy={busy} error={error} dirty={!!file || !!target}>
      <p className="text-sm text-muted">The document goes to your business&apos;s AI provider. Your own records are matched here in Atlas and are not sent.</p>
      <Select label="What is it?" help={NEXT[kind]} value={kind} onChange={(e) => { setKind(e.target.value as DocumentKind); setTarget(null); }}>
        {kinds.map((k) => <option key={k} value={k}>{DOCUMENTS[k]}</option>)}
      </Select>
      {kind === 'receipt' ? (
        <SearchSelect key="location" label="Warehouse" required placeholder="Where the goods arrived" value={target} onChange={setTarget} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
      ) : (
        <SearchSelect key="shipment" label="Shipment" required placeholder="Search number or receiver" value={target} onChange={setTarget} url={(q) => `/shipments?q=${q}${s.branchId ? `&branchId=${s.branchId}` : ''}`} toOption={(x) => ({ id: x.id, label: x.number, note: [x.receiverName, words(x.status)].filter(Boolean).join(' · ') })} />
      )}
      <FilePicker label="Photo or PDF" accept="image/jpeg,image/png,image/webp,application/pdf" help="JPG, PNG, WEBP or PDF, up to 10 MB" file={file} onChange={setFile} />
      {busy && <p role="status" className="text-sm text-muted">Reading the document. This can take a little while.</p>}
    </FormPage>
  );
}
