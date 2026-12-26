/** One trip: the seats, the passengers, and what happens next until it has arrived. */
'use client';
import { BusFront, Check, MoreHorizontal, Printer, Smartphone, Ticket } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLive } from '@/components/command/data';
import { Button, Confirm, DataTable, Dialog, EmptyState, Fact, Facts, Menu, MenuItem, Notice, Panel, RecordPage, SearchBox, StatCard, StatStrip, Steps, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, clock, exactMoney, money, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CancelDialog, DriverLinkDialog, HandledDialog, PassengerDialog, PayTicketDialog, SendTicket } from './dialogs';
import { BY, WhereMap } from './where-map';
import { Seats } from './seats';
import { FullTrip, known, long, PAID, Passenger, TicketBadge, TripBadge, TripStatus, useBusRights, way } from './types';

const AT: Record<TripStatus, number> = { scheduled: 0, boarding: 1, departed: 2, arrived: 3, cancelled: 0 };
type Doing = { what: 'pay' | 'change' | 'cancel' | 'send'; p: Passenger } | { what: 'cancelTrip' | 'depart' | 'arrive' | 'link' } | { what: 'handled'; problem: FullTrip['problems'][number] };

export function TripDetail({ id }: { id: string }) {
  const s = useSession();
  const may = useBusRights();
  const router = useRouter();
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const { data, error } = useLive<FullTrip>(`/bus-trips/${id}`, 30, version);
  const [mine, setMine] = useState<{ on: FullTrip | undefined; t: FullTrip }>();
  // What an action answered counts until the next time it is asked again.
  const t = mine && mine.on === data ? mine.t : data;
  const show = (x: FullTrip) => { setMine({ on: data, t: x }); setVersion(version + 1); };
  const [doing, setDoing] = useState<Doing | null>(null);
  const [q, setQ] = useState('');
  const { busy, error: failed, run } = useSave();
  const tz = s.branding.timezone, cur = s.branding.currency;
  const act = (path: string, said: string, body?: object) => run(async () => { show(await api<FullTrip>(`/bus-trips/${id}/${path}`, { method: 'POST', body })); setDoing(null); toast(said); });
  const done = (x: FullTrip) => { show(x); setDoing(null); };
  const y = t?.you;
  const live = t?.passengers.filter((p) => p.status !== 'cancelled') ?? [];
  const away = live.filter((p) => p.status === 'booked');
  const found = t?.passengers.filter((p) => !q || [p.name, p.number, p.phone, String(p.seat)].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase()))) ?? [];
  const board = (p: Passenger) => act(`tickets/${p.id}/board`, p.status === 'boarded' ? `${p.name} is off the bus again.` : `${p.name} is on the bus.`, { boarded: p.status !== 'boarded' });
  const sell = (seat?: number) => router.push(`/trips/${id}/sell${seat ? `?seat=${seat}` : ''}`);
  const crew = !!t?.vehicle && !!t.driver;

  const next = t && y && (
    y.arrive ? <Button onClick={() => setDoing({ what: 'arrive' })} icon={<Check className="h-4 w-4" />}>It arrived</Button>
    : y.depart ? <Button onClick={() => setDoing({ what: 'depart' })} icon={<BusFront className="h-4 w-4" />} disabled={!t.boarded} title={t.boarded ? undefined : 'Nobody is on the bus yet'}>The bus left</Button>
    : y.sell && t.sold < t.seats ? <Button onClick={() => sell()} icon={<Ticket className="h-4 w-4" />}>Sell tickets</Button> : null);

  const menu = (p: Passenger) => {
    const items = y && t && [
      y.sell && p.status !== 'cancelled' && !p.paidAt && <MenuItem key="pay" onClick={() => setDoing({ what: 'pay', p })}>They paid</MenuItem>,
      p.token && p.status !== 'cancelled' && <MenuItem key="send" onClick={() => setDoing({ what: 'send', p })}>Send the ticket</MenuItem>,
      y.sell && p.status !== 'cancelled' && <MenuItem key="change" onClick={() => setDoing({ what: 'change', p })}>Change seat or name</MenuItem>,
      p.status !== 'cancelled' && (p.paidAt ? y.refund && (y.sell || t.status === 'cancelled' || p.status === 'missed') : y.sell) && <MenuItem key="cancel" danger onClick={() => setDoing({ what: 'cancel', p })}>{p.paidAt ? 'Cancel and pay back' : 'Cancel the ticket'}</MenuItem>,
    ].filter(Boolean);
    return items && items.length > 0 && <Menu trigger={() => <Button size="sm" variant="ghost" aria-label={`More for ${p.name}`} icon={<MoreHorizontal className="h-4 w-4" />} />}>{items}</Menu>;
  };

  return (
    <>
      <RecordPage
        back={{ href: '/trips', label: 'Trips' }} title={t ? way(t) : 'Trip'} badge={t && <TripBadge trip={t} />} subtitle={t && `${t.number} · ${when(t.departsAt, tz)}`} error={t ? undefined : error} loading={!t}
        steps={t && (t.status === 'cancelled' ? undefined : <Steps label="How far it is" current={AT[t.status]} finished={t.status === 'arrived'} items={[{ label: 'Planned' }, { label: 'Boarding' }, { label: 'On the way', at: t.departedAt ? when(t.departedAt, tz) : undefined }, { label: 'Arrived', at: t.arrivedAt ? when(t.arrivedAt, tz) : undefined }]} />)}
        actions={t && y && <>
          {(y.change || y.link || t.passengers.length > 0) && <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
            {live.length > 0 && <MenuItem icon={<Printer className="h-4 w-4" />} onClick={() => router.push(`/trips/${id}/list`)}>Passenger list</MenuItem>}
            {y.link && <MenuItem icon={<Smartphone className="h-4 w-4" />} onClick={() => setDoing({ what: 'link' })}>Driver&apos;s link</MenuItem>}
            {y.change && <MenuItem onClick={() => router.push(`/trips/${id}/change`)}>Change the trip</MenuItem>}
            {y.change && <MenuItem danger onClick={() => setDoing({ what: 'cancelTrip' })}>Cancel the trip</MenuItem>}
          </Menu>}
          {y.depart && y.sell && t.sold < t.seats && <Button variant="secondary" onClick={() => sell()}>Sell tickets</Button>}
          {y.startBoarding && crew && <Button variant="secondary" busy={busy} onClick={() => act('boarding', 'Boarding has started.')}>Start boarding</Button>}
          {next}
        </>}
        side={t && <>
          {t.status !== 'cancelled' && <Panel title="Seats" action={<span className="text-xs text-muted">{t.seats - t.sold} free</span>}>
            <Seats seats={t.seats} passengers={t.passengers} only={y?.sell ? undefined : 'taken'} onSeat={(n, who) => (who ? setQ(who.number) : sell(n))} />
            {y?.sell && t.sold < t.seats && <p className="mt-4 text-center text-xs text-muted">Press a free seat to sell it, a taken one to see who sits there.</p>}
          </Panel>}
          <Panel title="The trip">
            <Facts>
              <Fact label="From">{t.from.name}, {t.from.city}</Fact><Fact label="To">{t.to.name}, {t.to.city}</Fact>
              <Fact label={t.departedAt ? 'Left' : 'Leaves'}>{when(t.departedAt ?? t.departsAt, tz)}</Fact>
              <Fact label={t.arrivedAt ? 'Arrived' : 'Arrives about'}>{t.status !== 'cancelled' && (t.arrivedAt ? when(t.arrivedAt, tz) : <>{when(t.where?.arrivesAt ?? new Date(new Date(t.departedAt ?? t.departsAt).getTime() + t.minutes * 60_000).toISOString(), tz)}{t.where && <span className="block text-xs font-normal text-muted">{BY[t.where.by]}</span>}</>)}</Fact>
              <Fact label="Bus">{t.vehicle && (s.can('vehicles.view') ? <TextLink href={`/vehicles/${t.vehicle.id}`}>{t.vehicle.registration}</TextLink> : t.vehicle.registration)}</Fact>
              <Fact label="Driver">{t.driver && (s.can('drivers.view') ? <TextLink href={`/drivers/${t.driver.id}`}>{t.driver.name}</TextLink> : t.driver.name)}</Fact>
              <Fact label="Usually takes">{long(t.minutes)}</Fact><Fact label="Fare">{may.prices && exactMoney(t.fare, cur)}</Fact>
            </Facts>
            {t.note && <p className="mt-5 whitespace-pre-line border-t border-line pt-4 text-sm text-muted">{t.note}</p>}
          </Panel>
        </>}
      >
        {failed && <Notice>{failed}</Notice>}
        {t && error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
        {t && y && <>
          {t.status === 'cancelled' && <Notice title="This trip was cancelled">{t.cancelReason && `${t.cancelReason.replace(/[.\s]+$/, '')}.`}{t.toRefund > 0 && ` ${t.toRefund} ${t.toRefund === 1 ? 'passenger still gets' : 'passengers still get'} money back.`}</Notice>}
          {!crew && ['scheduled', 'boarding'].includes(t.status) && <Notice tone="warn" title={!t.vehicle && !t.driver ? 'No bus and no driver yet' : t.vehicle ? 'No driver yet' : 'No bus yet'}>Boarding can start once both are chosen.{y.change && <> <Link href={`/trips/${id}/change`} className="font-medium underline">Choose now</Link></>}</Notice>}
          {t.problems.map((p) => (
            <Notice key={p.id} tone={['sos', 'accident', 'breakdown'].includes(p.kind) ? 'bad' : 'warn'} title={`${p.title}, ${ago(p.at)}`}>
              {p.note ? `${p.note} ` : ''}{p.latitude != null && <><a className="font-medium underline" href={`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=15/${p.latitude}/${p.longitude}`} target="_blank" rel="noreferrer">See the place</a>{y.handle && ' · '}</>}
              {y.handle && <button type="button" className="font-medium underline" onClick={() => setDoing({ what: 'handled', problem: p })}>Mark as handled</button>}
            </Notice>
          ))}
          {t.where && (t.where.position ? <WhereMap where={t.where} to={t.to.name} type={t.vehicle?.type ?? 'bus'} country={s.branding.country} motion={s.motion} /> : <Notice tone="info">Nobody shares where the bus is.{y.link && <> <button type="button" className="font-medium underline" onClick={() => setDoing({ what: 'link' })}>Send the driver their link</button></>}</Notice>)}
          <StatStrip>
            <StatCard label="Seats sold" value={`${t.sold} of ${t.seats}`} hint={`${Math.round((t.sold / t.seats) * 100)}% full`} />
            <StatCard label="On the bus" value={t.boarded} hint={t.status === 'boarding' ? `${away.length} still to come` : t.status === 'scheduled' ? 'Boarding has not started' : t.status === 'cancelled' ? 'It never left' : `${live.filter((p) => p.status === 'missed').length} missed it`} />
            {t.unpaid > 0 && <StatCard label="Not paid" value={t.unpaid} hint={t.departedAt ? 'They were not on the bus' : "They can't get on yet"} tone="warn" />}
            {may.prices && <StatCard label="Ticket money" value={money(t.takings, cur)} hint="Paid, less what went back" />}
          </StatStrip>
          <Panel title="Passengers" pad={false} action={t.passengers.length > 6 || q ? <div className="w-56"><SearchBox value={q} onChange={setQ} placeholder="Name, seat or ticket" /></div> : undefined}>
            <DataTable<Passenger>
              rows={found} rowKey={(p) => p.id}
              columns={[
                { key: 'who', header: 'Passenger', cell: (p) => <><span className={`font-medium ${p.status === 'cancelled' ? 'text-muted line-through' : ''}`}>{p.name}</span><span className="block text-xs text-muted">{p.number}{p.cancelReason && ` · ${p.cancelReason}`}</span></> },
                { key: 'seat', header: 'Seat', cell: (p) => <span className="font-medium tabular-nums">{p.seat}</span> },
                { key: 'phone', header: 'Phone', keep: true, cell: (p) => (known(p.phone) ? <TextLink href={`tel:${p.phone}`}>{p.phone}</TextLink> : p.phone ?? '—') },
                { key: 'paid', header: 'Paid', keep: true, cell: (p) => <>{p.paidBy ? PAID[p.paidBy] : '—'}{p.paidAt && <span className="block text-xs text-muted">{clock(p.paidAt, tz)}</span>}</> },
                { key: 'do', header: '', align: 'right', cell: (p) => <span className="flex items-center justify-end gap-1">
                  {y.board && p.status !== 'cancelled' && (p.paidAt ? <Button size="sm" variant={p.status === 'boarded' ? 'ghost' : 'secondary'} busy={busy} onClick={() => board(p)}>{p.status === 'boarded' ? 'Not on it' : 'Get on'}</Button> : y.sell && <Button size="sm" variant="secondary" onClick={() => setDoing({ what: 'pay', p })}>Pay first</Button>)}
                  {t.status === 'cancelled' && y.refund && p.paidAt && p.status !== 'cancelled' ? <Button size="sm" variant="secondary" onClick={() => setDoing({ what: 'cancel', p })}>Pay back</Button> : menu(p)}
                </span> },
                { key: 'status', header: 'Status', cell: (p) => <TicketBadge of={p} /> },
              ]}
              empty={q ? <EmptyState title="Nobody found" action={<Button variant="secondary" onClick={() => setQ('')}>Show everybody</Button>}>No passenger with that name, seat or ticket.</EmptyState> : <EmptyState title="No seat is sold yet" action={y.sell && <Button variant="secondary" onClick={() => sell()}>Sell the first one</Button>}>Passengers show here with their seat and whether they paid.</EmptyState>}
            />
          </Panel>
        </>}
      </RecordPage>
      {t && doing?.what === 'pay' && <PayTicketDialog trip={t} passenger={doing.p} onClose={() => setDoing(null)} onDone={done} />}
      {t && doing?.what === 'change' && <PassengerDialog trip={t} passenger={doing.p} onClose={() => setDoing(null)} onDone={done} />}
      {t && doing?.what === 'cancel' && <CancelDialog trip={t} passenger={doing.p} onClose={() => setDoing(null)} onDone={done} />}
      {t?.driver && doing?.what === 'link' && <DriverLinkDialog trip={t} onClose={() => setDoing(null)} />}
      {t && doing?.what === 'handled' && <HandledDialog trip={t} problem={doing.problem} onClose={() => setDoing(null)} onDone={() => { setDoing(null); setVersion(version + 1); }} />}
      {t && doing?.what === 'cancelTrip' && <CancelDialog trip={t} onClose={() => setDoing(null)} onDone={done} />}
      {t && doing?.what === 'send' && doing.p.token && <Dialog open onClose={() => setDoing(null)} title={`Send ${doing.p.name} the ticket`} footer={<Button variant="secondary" onClick={() => setDoing(null)}>Close</Button>}><SendTicket trip={t} ticket={{ ...doing.p, token: doing.p.token }} /></Dialog>}
      {t && <Confirm open={doing?.what === 'depart'} onClose={() => setDoing(null)} onConfirm={() => act('depart', `${t.number} is on the way.`)} busy={busy} title="Has the bus left?" confirmLabel="Yes, it left">
        {t.boarded} {t.boarded === 1 ? 'passenger is' : 'passengers are'} on the bus. {away.length > 0 && <>{away.length === 1 ? `${away[0].name} is not, and is` : `${away.length} are not, and are`} written down as having missed it. </>}After this no more seats can be sold.
      </Confirm>}
      {t && <Confirm open={doing?.what === 'arrive'} onClose={() => setDoing(null)} onConfirm={() => act('arrive', `${t.number} has arrived.`)} busy={busy} title={`Has it arrived at ${t.to.name}?`} confirmLabel="Yes, it arrived">The bus and the driver are free for another trip.</Confirm>}
    </>
  );
}
