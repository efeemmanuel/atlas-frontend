/** Add or edit a rider. */
'use client';
import { FormDrawer, Input, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { useFields } from '@/lib/session';
import { BranchField, useFirstBranch } from './branch-field';
import { Driver, EMPLOYMENT } from './types';

export function DriverForm({ driver: d, onClose, onSaved }: { driver: Driver | null; onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast();
  const first = useFirstBranch();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({
    branchId: d?.branchId ?? first,
    fullName: d?.fullName ?? '',
    phone: d?.phone ?? '',
    email: d?.email ?? '',
    licenceNumber: d?.licenceNumber ?? '',
    licenceClass: d?.licenceClass ?? '',
    licenceIssuedAt: d?.licenceIssuedAt ?? '',
    licenceExpiresAt: d?.licenceExpiresAt ?? '',
    employmentType: (d?.employmentType ?? 'employee') as string,
    emergencyContactName: d?.emergencyContactName ?? '',
    emergencyContactPhone: d?.emergencyContactPhone ?? '',
  });
  const ask = useFields('rider');
  const licence = ask('licence', d?.licenceNumber || d?.licenceExpiresAt), more = ask('licenceMore', d?.licenceClass || d?.licenceIssuedAt), email = ask('email', d?.email), work = ask('employment'), help = ask('emergency', d?.emergencyContactName || d?.emergencyContactPhone);
  const save = () =>
    run(async () => {
      const { branchId, ...rest } = f;
      const body = {
        ...rest,
        ...(branchId !== d?.branchId && { branchId }),
        email: text(f.email),
        licenceNumber: text(f.licenceNumber),
        licenceExpiresAt: text(f.licenceExpiresAt),
        licenceClass: text(f.licenceClass),
        licenceIssuedAt: text(f.licenceIssuedAt),
        emergencyContactName: text(f.emergencyContactName),
        emergencyContactPhone: text(f.emergencyContactPhone),
      };
      const saved = await api<Driver>(d ? `/drivers/${d.id}` : '/drivers', { method: d ? 'PATCH' : 'POST', body: d ? { ...body, updatedAt: d.updatedAt } : body });
      toast(d ? `${saved.fullName} saved.` : `${saved.fullName} added.`);
      onSaved(saved.id);
    });

  return (
    <FormDrawer title={d ? `Edit ${d.fullName}` : 'Add rider'} submitLabel={d ? 'Save' : 'Add rider'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <Input label="Full name" required maxLength={150} {...bind('fullName')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Phone" type="tel" required maxLength={25} {...bind('phone')} />
        {email.show && <Input label="Email" type="email" required={email.required} {...bind('email')} />}
      </div>
      <BranchField current={d?.branchId} value={f.branchId} onChange={(branchId) => set({ branchId })} />
      {(licence.show || more.show) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {licence.show && <Input label="Licence number" required={licence.required} maxLength={30} {...bind('licenceNumber')} />}
          {licence.show && <Input label="Licence expires" type="date" required={licence.required} {...bind('licenceExpiresAt')} />}
          {more.show && <Input label="Licence class" required={more.required} maxLength={20} {...bind('licenceClass')} />}
          {more.show && <Input label="Licence issued" type="date" required={more.required} {...bind('licenceIssuedAt')} />}
        </div>
      )}
      {work.show && (
        <Select label="Works with you as" help={EMPLOYMENT.find((e) => e.value === f.employmentType)?.about} {...bind('employmentType')}>
          {EMPLOYMENT.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
        </Select>
      )}
      {help.show && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Emergency contact" required={help.required} maxLength={150} {...bind('emergencyContactName')} />
          <Input label="Emergency phone" type="tel" required={help.required} maxLength={25} {...bind('emergencyContactPhone')} />
        </div>
      )}
    </FormDrawer>
  );
}
