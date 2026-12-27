/** Add or edit a rider. */
'use client';
import { FormDrawer, Input, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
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
  const save = () =>
    run(async () => {
      const { branchId, ...rest } = f;
      const body = {
        ...rest,
        ...(branchId !== d?.branchId && { branchId }),
        email: text(f.email),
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
        <Input label="Email" type="email" {...bind('email')} />
      </div>
      <BranchField current={d?.branchId} value={f.branchId} onChange={(branchId) => set({ branchId })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Licence number" required maxLength={30} {...bind('licenceNumber')} />
        <Input label="Licence class" maxLength={20} {...bind('licenceClass')} />
        <Input label="Licence issued" type="date" {...bind('licenceIssuedAt')} />
        <Input label="Licence expires" type="date" required {...bind('licenceExpiresAt')} />
      </div>
      <Select label="Works with you as" help={EMPLOYMENT.find((e) => e.value === f.employmentType)?.about} {...bind('employmentType')}>
        {EMPLOYMENT.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Emergency contact" maxLength={150} {...bind('emergencyContactName')} />
        <Input label="Emergency phone" type="tel" maxLength={25} {...bind('emergencyContactPhone')} />
      </div>
    </FormDrawer>
  );
}
