/**
 * Fill a list from a spreadsheet: upload, see what each row will do, confirm, watch it run, read the result.
 * Nothing is saved until the person confirms. The address keeps the import (?job=), so a refresh doesn't lose it.
 */
'use client';
import { Download } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, DataTable, EmptyState, FilePicker, Notice, PageHeader, PageNotFound, Pager, Panel, Skeleton, StatCard, Steps, Tabs, useToast } from '@/components/ui';
import { api, download } from '@/lib/api';
import { num, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { ImportKind, IMPORTS, useCanImport } from './kinds';

interface Job { id: string; fileName: string; status: 'ready' | 'running' | 'completed' | 'failed' | 'cancelled'; totalRows: number; validRows: number; successCount: number; failedCount: number }
interface Row { rowNumber: number; data: Record<string, string>; status: 'valid' | 'invalid' | 'done' | 'failed' | 'skipped'; errorCode: string | null; errorMessage: string | null }

const PAGE = 50;
const ROW_LABELS: Record<Row['status'], string> = { valid: 'Ready', invalid: 'Has a problem', done: 'Done', failed: 'Failed', skipped: 'Not run' };

export function ImportPage({ kind }: { kind: ImportKind }) {
  const router = useRouter();
  const allowed = useCanImport(kind);
  const job = useSearchParams().get('job');
  if (!allowed) return <PageNotFound />;
  const k = IMPORTS[kind];
  const open = (id: string | null) => router.replace(`${k.list}/import${id ? `?job=${id}` : ''}`);
  return (
    <div className="form-page mx-auto max-w-5xl space-y-4">
      <PageHeader back={{ href: k.list, label: k.title }} title={`Import ${k.title.toLowerCase()}`} />
      {job ? <Review key={job} kind={kind} id={job} onAgain={() => open(null)} /> : <Upload key={router.bfcacheId} kind={kind} onReady={open} />}
    </div>
  );
}

function Progress({ at, finished, failed }: { at: number; finished?: boolean; failed?: boolean }) {
  return <Steps label="Import progress" current={at} finished={finished} failed={failed} items={[{ label: 'Upload' }, { label: 'Check' }, { label: 'Import' }]} />;
}

function Upload({ kind, onReady }: { kind: ImportKind; onReady: (id: string) => void }) {
  const k = IMPORTS[kind];
  const { busy, error, run } = useSave();
  const template = useSave();
  const [file, setFile] = useState<File | null>(null);
  const upload = () =>
    run(async () => {
      const body = new FormData();
      body.append('file', file!);
      onReady((await api<Job>(k.path, { method: 'POST', body })).id);
    });
  return (
    <>
      <Progress at={0} />
      {(error || template.error) && <Notice>{error || template.error}</Notice>}
      <Panel title="1. Fill in the template">
        <p className="mb-4 text-sm text-muted">{k.about} The template has the right columns and example rows. Replace the examples with your own.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" busy={template.busy} icon={<Download className="h-4 w-4" />} onClick={() => template.run(() => download(`${k.path}/template?format=xlsx`))}>Excel template</Button>
          <Button variant="secondary" disabled={template.busy} icon={<Download className="h-4 w-4" />} onClick={() => template.run(() => download(`${k.path}/template?format=csv`))}>CSV template</Button>
        </div>
      </Panel>
      <Panel title="2. Upload it">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) upload(); }}>
          <FilePicker label="Spreadsheet" accept=".csv,.xlsx" required help="Excel (.xlsx) or CSV, up to 2,000 rows and 5 MB" file={file} onChange={setFile} />
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">Nothing is saved yet. You see every row first.</p>
            <Button type="submit" busy={busy} disabled={!file}>Check the file</Button>
          </div>
        </form>
      </Panel>
    </>
  );
}

function Review({ kind, id, onAgain }: { kind: ImportKind; id: string; onAgain: () => void }) {
  const k = IMPORTS[kind];
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [job, setJob] = useState<Job>();
  const [rows, setRows] = useState<Row[]>();
  const [loadError, setLoadError] = useState('');
  const [show, setShow] = useState<'' | 'good' | 'bad'>('');
  const [page, setPage] = useState(1);
  const [stopping, setStopping] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([api<Job>(`${k.path}/${id}`), api<Row[]>(`${k.path}/${id}/rows`)]).then(
        ([j, r]) => {
          setJob(j);
          setRows(r);
          setLoadError('');
        },
        (e) => setLoadError(e.message),
      ),
    [k.path, id],
  );
  useEffect(() => {
    load();
  }, [load]);

  // While it runs, ask how far it is; read the rows again once it ends.
  const running = job?.status === 'running';
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      api<Job>(`${k.path}/${id}`).then((j) => (j.status === 'running' ? setJob(j) : load()), () => undefined);
    }, 2000);
    return () => clearInterval(t);
  }, [running, k.path, id, load]);

  if (loadError && !job) return <><Notice>{loadError}</Notice><Button variant="secondary" onClick={onAgain}>Upload a file</Button></>;
  if (!job || !rows) return <Panel><Skeleton className="h-48 w-full" /></Panel>;

  const ready = job.status === 'ready';
  const ended = !ready && !running;
  const bad = rows.filter((r) => r.status === 'invalid' || r.status === 'failed');
  const good = rows.filter((r) => !bad.includes(r));
  const shown = show === 'bad' ? bad : show === 'good' ? good : rows;
  const columns = Object.keys(rows[0]?.data ?? {}).filter((c) => rows.some((r) => r.data[c]));
  const done = job.successCount + job.failedCount;
  const pick = (v: typeof show) => {
    setShow(v);
    setPage(1);
  };
  const confirm = () => run(async () => setJob(await api<Job>(`${k.path}/${id}/confirm`, { method: 'POST' })));
  const cancel = () =>
    run(async () => {
      await api(`${k.path}/${id}/cancel`, { method: 'POST' });
      setStopping(false);
      toast(ready ? 'Import cancelled. Nothing was saved.' : 'Import stopped.');
      if (ready) onAgain();
      else await load();
    });

  return (
    <>
      <Progress at={ready ? 1 : 2} finished={job.status === 'completed'} failed={job.status === 'failed' || job.status === 'cancelled'} />
      {(error || loadError) && <Notice>{error || loadError}</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Rows in the file" value={num(job.totalRows)} hint={job.fileName} />
        <StatCard label={ready ? 'Ready to import' : 'Imported'} value={num(ready ? job.validRows : job.successCount)} />
        <StatCard label={ready ? 'With a problem' : 'Not imported'} value={num(ready ? bad.length : running ? bad.length + job.failedCount : job.totalRows - job.successCount)} tone={bad.length ? 'warn' : undefined} />
      </div>
      {ready && !!bad.length && <Notice tone="warn">{job.validRows ? 'Rows with a problem are left out. Import the rest now, or fix the file and upload it again.' : 'No row can be imported. Fix the file and upload it again.'}</Notice>}
      {running && <div role="status"><Notice tone="info">{`Importing: ${num(done)} of ${num(job.validRows)} rows done. You can leave this page; it carries on.`}</Notice></div>}
      {job.status === 'completed' && <Notice tone={bad.length ? 'warn' : 'ok'}>{bad.length ? `Finished. ${num(bad.length)} ${bad.length === 1 ? 'row was' : 'rows were'} not imported. Download the result, fix those rows and upload them again.` : 'Finished. Every row was imported.'}</Notice>}
      {job.status === 'cancelled' && <Notice tone="warn">This import was stopped. Rows marked Done were saved.</Notice>}
      {job.status === 'failed' && <Notice>This import stopped because of a problem. Rows marked Done were saved.</Notice>}

      <Panel pad={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 pt-2">
          <Tabs value={show} onChange={pick} items={[{ value: '', label: 'All rows' }, { value: 'good', label: ready ? 'Ready' : 'Without problems' }, { value: 'bad', label: 'Problems', count: bad.length }]} />
        </div>
        <DataTable
          rows={shown.slice((page - 1) * PAGE, page * PAGE)}
          rowKey={(r) => String(r.rowNumber)}
          columns={[
            { key: 'row', header: 'Row', cell: (r) => r.rowNumber },
            { key: 'status', header: 'Result', cell: (r) => <><Badge status={r.status}>{ROW_LABELS[r.status]}</Badge>{r.errorMessage && <span className="mt-1 block min-w-48 text-xs text-muted">{r.errorMessage}</span>}</> },
            ...columns.map((c) => ({ key: c, header: words(c), className: 'whitespace-nowrap', cell: (r: Row) => r.data[c] || '—' })),
          ]}
          empty={<EmptyState title={show === 'bad' ? 'No problems' : 'No rows'}>{show === 'bad' ? 'Every row looks right.' : 'Look under Problems.'}</EmptyState>}
        />
        <Pager page={page} limit={PAGE} total={shown.length} onChange={setPage} />
      </Panel>

      <div className="flex flex-wrap justify-end gap-2">
        {ready && <Button variant="secondary" disabled={busy} onClick={cancel}>Cancel</Button>}
        {running && <Button variant="secondary" onClick={() => setStopping(true)}>Stop</Button>}
        {ready && <Button busy={busy} disabled={!job.validRows} onClick={confirm}>{`Import ${num(job.validRows)} ${job.validRows === 1 ? 'row' : 'rows'}`}</Button>}
        {ended && <Button variant="secondary" onClick={onAgain}>Import another file</Button>}
        {ended && <Button busy={busy} icon={<Download className="h-4 w-4" />} onClick={() => run(() => download(`${k.path}/${id}/result?format=xlsx`))}>Download the result</Button>}
      </div>
      <Confirm open={stopping} onClose={() => setStopping(false)} onConfirm={cancel} busy={busy} title="Stop this import?" confirmLabel="Stop" danger>
        Rows already done stay saved. The rest are not imported.
      </Confirm>
    </>
  );
}
