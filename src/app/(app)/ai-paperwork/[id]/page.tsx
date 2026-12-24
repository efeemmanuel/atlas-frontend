/** One document that was read: check it and save the record, or see what became of it. */
'use client';
import { useParams, useRouter } from 'next/navigation';
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { useDocumentKinds } from '@/components/captures/access';
import { CaptureBadge, DiscardButton, ReadHint, SourceLink } from '@/components/captures/parts';
import { CostDraft, DocumentCapture, DOCUMENTS, ReceiptDraft, readingOf, readingOfLine, WaybillDraft } from '@/components/captures/types';
import { usePeople } from '@/components/handovers/people';
import { toProduct } from '@/components/stock/pickers';
import { ReceiptForm } from '@/components/stock/receipt-form';
import { Fact, Facts, FormPage, FormSection, Input, ListSelect, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, todayIn, when } from '@/lib/format';
import { text, useForm, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

const BACK = { href: '/ai-paperwork', label: 'AI paperwork' };
const SAVED = { receipt: { module: 'stock_records', permission: 'inventory.view', label: 'Open the goods receipt' }, waybill: { module: 'shipments', permission: 'shipments.view', label: 'Open the shipment' }, cost: { module: 'shipments', permission: 'shipments.view', label: 'Open the shipment' } };
const NEEDS = { receipt: 'inventory.receive', waybill: 'shipments.manage', cost: 'costs.record' };

export default function PaperworkRoute() {
  const s = useSession();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const kinds = useDocumentKinds();
  const [c, setCapture] = useState<DocumentCapture>();
  const [error, setError] = useState('');
  const load = useCallback(() => api(`/document-captures/${id}`).then(setCapture, (e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);
  const person = usePeople([c?.createdBy]);

  const checking = !!c?.draft && c.status === 'review' && kinds.includes(c.kind) && s.canAt(NEEDS[c.kind], c.branchId);
  // Names of what was matched; the form waits for them, because it fills itself in only once.
  const receipt = checking && c.kind === 'receipt' ? (c.draft as ReceiptDraft) : null;
  const productIds = receipt?.lines.flatMap((l) => l.productId ?? []) ?? [];
  const seesSuppliers = s.moduleOn('suppliers') && s.can('partners.view');
  const supplierId = seesSuppliers ? (receipt?.supplier.id ?? null) : null;
  const locationId = receipt ? c!.locationId : null;
  const shipmentId = c && c.kind !== 'receipt' && s.moduleOn('shipments') && s.can('shipments.view') ? c.shipmentId : null;
  const products = useRecords<{ id: string; name: string }>('/products', productIds);
  const suppliers = useRecords<{ id: string; name: string }>('/partners', [supplierId]);
  const locations = useRecords<{ id: string; name: string }>('/locations', [locationId]);
  const shipments = useRecords<{ id: string; number: string }>('/shipments', [shipmentId]);
  const named = productIds.every((p) => p in products) && (!supplierId || supplierId in suppliers) && (!locationId || locationId in locations) && (!shipmentId || shipmentId in shipments);

  if (!c || !checking || !named) {
    const result = c && SAVED[c.kind];
    const resultId = c?.kind === 'receipt' ? c.resultId : c?.shipmentId;
    return (
      <RecordPage back={BACK} title={c ? c.fileName : 'Document'} badge={c && <CaptureBadge status={c.status} />} subtitle={c && `${DOCUMENTS[c.kind]}, read ${when(c.createdAt, s.branding.timezone)} by ${c.createdBy === s.user.id ? 'you' : person(c.createdBy)}`} error={error} loading={!c || (checking && !named)} actions={c?.status === 'review' && <DiscardButton path={`/document-captures/${id}`} onDone={load} />}>
        {c?.status === 'review' && <Notice tone="info">Your role can&apos;t save this kind of document, so someone else needs to check it.</Notice>}
        {c?.status === 'unreadable' && <Notice tone="warn">Nothing useful could be read from this document. Try a clearer photo, or enter it by hand.</Notice>}
        {c && (
          <Panel title="Document">
            <Facts>
              <Fact label="Kind">{DOCUMENTS[c.kind]}</Fact>
              <Fact label="File">{c.fileName}</Fact>
              <Fact label="Original">{c.sourceFileId && <SourceLink fileId={c.sourceFileId} label="Open the original" />}</Fact>
            </Facts>
          </Panel>
        )}
        {c?.status === 'saved' && result && resultId && s.moduleOn(result.module) && s.can(result.permission) && <p className="text-sm"><TextLink href={`${c.kind === 'receipt' ? '/goods-receipts' : '/shipments'}/${resultId}`}>{result.label}</TextLink></p>}
      </RecordPage>
    );
  }

  const path = `/document-captures/${id}`;
  const number = shipmentId ? shipments[shipmentId]?.number : undefined;
  const shell = {
    path,
    source: (
      <FormSection title="Document" hint="Compare the paper with the fields below.">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="break-all text-fg">{c.fileName}</span>
          <SourceLink fileId={c.sourceFileId} label="Open the original" />
          {number && <TextLink href={`/shipments/${shipmentId}`}>{`Shipment ${number}`}</TextLink>}
        </div>
      </FormSection>
    ),
    actions: <DiscardButton path={path} onDone={load} />,
  };
  const onClose = () => router.replace('/ai-paperwork');
  const toShipment = () => router.replace(shipmentId ? `/shipments/${shipmentId}` : '/ai-paperwork');

  if (c.kind === 'waybill') return <WaybillForm key={router.bfcacheId} {...shell} draft={c.draft as WaybillDraft} onClose={onClose} onSaved={toShipment} />;
  if (c.kind === 'cost') return <CostForm key={router.bfcacheId} {...shell} draft={c.draft as CostDraft} onClose={onClose} onSaved={toShipment} />;
  const known = (from: Record<string, { name: string } | null>, x: string | null) => (x && from[x] ? { id: x, label: from[x].name } : null);
  return (
    <ReceiptForm
      key={router.bfcacheId}
      location={known(locations, locationId)}
      supplier={known(suppliers, supplierId)}
      onClose={onClose}
      onSaved={(r) => router.replace(`/goods-receipts/${r.id}`)}
      start={{
        ...shell,
        path: `${path}/receipt`,
        supplierRead: readingOf(receipt!.supplier),
        receivedAt: receipt!.receivedAt ?? '',
        reference: receipt!.reference ?? '',
        lines: receipt!.lines.map((l) => ({
          key: l.lineNumber,
          product: l.productId && products[l.productId] ? toProduct(products[l.productId]) : null,
          quantity: l.quantity?.toString() ?? '',
          batchNumber: l.batchNumber ?? '',
          manufacturedAt: l.manufacturedAt ?? '',
          expiresAt: l.expiresAt ?? '',
          read: readingOfLine(l),
        })),
      }}
    />
  );
}

interface FormProps<T> { path: string; source: ReactNode; actions: ReactNode; draft: T; onClose: () => void; onSaved: () => void }

function WaybillForm({ path, source, actions, draft: d, onClose, onSaved }: FormProps<WaybillDraft>) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind, dirty } = useForm({ providerName: d.providerName ?? '', providerContact: d.providerContact ?? '', providerReference: d.providerReference ?? '' });
  const save = () =>
    run(async () => {
      await api(`${path}/waybill`, { method: 'POST', body: { providerName: f.providerName, providerContact: text(f.providerContact), providerReference: text(f.providerReference) } });
      toast(`Shipment given to ${f.providerName}.`);
      onSaved();
    });
  const also = [d.pickupDate && `pickup ${day(d.pickupDate)}`, d.expectedDeliveryDate && `delivery ${day(d.expectedDeliveryDate)}`, d.receiverName && `receiver ${d.receiverName}`, d.notes].filter(Boolean);
  return (
    <FormPage back={BACK} title="Check this waybill" submitLabel="Save to the shipment" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty} actions={actions}>
      {source}
      <FormSection title="Transport company">
        <ReadHint reading={{ text: null, suggestions: [], warnings: d.warnings }} />
        <Input label="Company" required maxLength={150} {...bind('providerName')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Contact" maxLength={150} {...bind('providerContact')} />
          <Input label="Waybill number" maxLength={100} {...bind('providerReference')} />
        </div>
        {!!also.length && <p className="text-xs text-muted">Also on the paper, not saved: {also.join(', ')}.</p>}
      </FormSection>
    </FormPage>
  );
}

function CostForm({ path, source, actions, draft: d, onClose, onSaved }: FormProps<CostDraft>) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [types, setTypes] = useState<{ id: string; name: string; isActive: boolean }[]>([]);
  const { f, set, bind, dirty } = useForm({ typeId: d.costType.id ?? '', amount: d.amount?.toString() ?? '', costDate: d.costDate ?? todayIn(s.branding.timezone), receiptReference: d.receiptReference ?? '', note: d.vendor ?? '' });
  useEffect(() => {
    api('/cost-types').then(setTypes, (e) => setError(e.message));
  }, [setError]);
  const save = () =>
    run(async () => {
      await api(`${path}/cost`, { method: 'POST', body: { costTypeId: f.typeId, amount: Number(f.amount), costDate: f.costDate, receiptReference: text(f.receiptReference), note: text(f.note) } });
      toast('Cost added to the shipment.');
      onSaved();
    });
  return (
    <FormPage back={BACK} title="Check this expense" submitLabel="Add the cost" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty} actions={actions}>
      {source}
      <FormSection title="Cost">
        <ListSelect label="What for" required placeholder="Search cost types" options={types.filter((t) => t.isActive).map((t) => ({ id: t.id, label: t.name }))} value={f.typeId} onChange={(typeId) => set({ typeId })} />
        <ReadHint reading={readingOf(d.costType)} chosen={!!f.typeId} onPick={(typeId) => set({ typeId })} />
        <ReadHint reading={{ text: null, suggestions: [], warnings: d.warnings }} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={`Amount (${s.branding.currency})`} type="number" required min={0.01} step="0.01" {...bind('amount')} />
          <Input label="Date" type="date" required {...bind('costDate')} />
        </div>
        <Input label="Receipt number" maxLength={100} {...bind('receiptReference')} />
        <Textarea label="Note" maxLength={500} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}
