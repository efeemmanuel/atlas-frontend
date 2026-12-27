/** The business's own details, and the country, currency and time zone everything is shown in. */
'use client';
import { useEffect, useState } from 'react';
import { Button, Input, ListSelect, Notice, Panel, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Organisation } from './types';

interface Country { code: string; name: string; currency: string; timezone: string }
const CURRENCIES = Intl.supportedValuesOf('currency');
const ZONES = [...new Set([...Intl.supportedValuesOf('timeZone'), 'UTC'])];
const names = (type: 'currency' | 'region') => new Intl.DisplayNames('en', { type });

export function BusinessForm({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [countries, setCountries] = useState<Country[]>([]);
  const [saved, setSaved] = useState('');
  // When it was last saved, so a second save from this open form isn't taken for somebody else's.
  const [at, setAt] = useState(org.updatedAt);
  const { f, set, bind, dirty } = useForm({
    tradingName: org.tradingName,
    legalName: org.legalName ?? '',
    contactEmail: org.contactEmail ?? '',
    contactPhone: org.contactPhone ?? '',
    line1: org.address.line1 ?? '',
    city: org.address.city ?? '',
    state: org.address.state ?? '',
    country: org.country,
    currency: org.currency,
    timezone: org.timezone,
  });
  useEffect(() => {
    api('/countries').then(setCountries, () => null); // the current country still shows
  }, []);
  const changed = saved ? JSON.stringify(f) !== saved : dirty;
  // A country brings its own currency and time zone; both can still be changed.
  const pickCountry = (code: string) => {
    const c = countries.find((x) => x.code === code);
    set({ country: code, ...(c && { currency: c.currency, timezone: c.timezone }) });
  };
  const save = () =>
    run(async () => {
      const { line1, city, state, ...rest } = f;
      const done = await api<Organisation>('/settings/organisation', {
        method: 'PATCH',
        body: { ...rest, updatedAt: at, legalName: text(f.legalName), contactEmail: text(f.contactEmail), address: { line1: text(line1), city: text(city), state: text(state) } },
      });
      setAt(done.updatedAt);
      setSaved(JSON.stringify(f));
      await s.reloadBranding();
      toast('Settings saved.');
    });

  return (
    <Panel>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <fieldset disabled={readOnly} className="min-w-0 space-y-4">
          {error && <Notice>{error}</Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Business name" required maxLength={150} {...bind('tradingName')} />
            <Input label="Registered name" maxLength={200} {...bind('legalName')} />
            <Input label="Email" type="email" {...bind('contactEmail')} />
            <Input label="Phone" type="tel" maxLength={25} {...bind('contactPhone')} />
          </div>
          <Input label="Address" maxLength={200} {...bind('line1')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="City" maxLength={100} {...bind('city')} />
            <Input label="State" maxLength={100} {...bind('state')} />
            <ListSelect label="Country" help="Phone numbers without a country code are read as this country's" value={f.country} onChange={pickCountry} options={(countries.some((c) => c.code === f.country) ? countries : [{ code: f.country, name: names('region').of(f.country) ?? f.country }, ...countries]).map((c) => ({ id: c.code, label: c.name }))} />
            <ListSelect label="Time zone" value={f.timezone} onChange={(timezone) => set({ timezone })} options={(ZONES.includes(f.timezone) ? ZONES : [f.timezone, ...ZONES]).map((z) => ({ id: z, label: z.replace(/_/g, ' ') }))} />
            <ListSelect label="Currency" help="Stays the same once there are deliveries or invoices" value={f.currency} onChange={(currency) => set({ currency })} options={CURRENCIES.map((c) => ({ id: c, label: `${c} · ${names('currency').of(c)}` }))} />
          </div>
          {!readOnly && <div className="flex justify-end"><Button type="submit" busy={busy} disabled={!changed}>Save</Button></div>}
        </fieldset>
      </form>
    </Panel>
  );
}
