/** Add or edit a vehicle. */
'use client';
import { FormDrawer, Input, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { words } from '@/lib/format';
import { number, text, useForm, useSave } from '@/lib/records';
import { useFields } from '@/lib/session';
import { BranchField, useFirstBranch } from './branch-field';
import { Vehicle, VEHICLE_TYPES } from './types';

export function VehicleForm({ vehicle: v, onClose, onSaved }: { vehicle: Vehicle | null; onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast();
  const first = useFirstBranch();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({
    branchId: v?.branchId ?? first,
    registrationNumber: v?.registrationNumber ?? '',
    type: v?.type ?? '',
    make: v?.make ?? '',
    model: v?.model ?? '',
    year: v?.year?.toString() ?? '',
    colour: v?.colour ?? '',
    capacity: v?.capacity?.toString() ?? '',
    capacityUnit: v?.capacityUnit ?? '',
    ownership: (v?.ownership ?? 'owned') as string,
    odometerKm: v?.odometerKm.toString() ?? '0',
  });
  const ask = useFields('vehicle');
  const make = ask('make', v?.make || v?.model), year = ask('year', v?.year), colour = ask('colour', v?.colour), capacity = ask('capacity', v?.capacity), ownership = ask('ownership'), odometer = ask('odometer', v?.odometerKm);
  const save = () =>
    run(async () => {
      const { branchId, ...rest } = f;
      const body = {
        ...rest,
        ...(branchId !== v?.branchId && { branchId }),
        make: text(f.make),
        model: text(f.model),
        year: number(f.year),
        colour: text(f.colour),
        capacity: number(f.capacity),
        capacityUnit: text(f.capacityUnit),
        odometerKm: Number(f.odometerKm),
      };
      const saved = await api<Vehicle>(v ? `/vehicles/${v.id}` : '/vehicles', { method: v ? 'PATCH' : 'POST', body: v ? { ...body, updatedAt: v.updatedAt } : body });
      toast(v ? `${saved.registrationNumber} saved.` : `${saved.registrationNumber} added. Add its documents next.`);
      onSaved(saved.id);
    });

  return (
    <FormDrawer title={v ? `Edit ${v.registrationNumber}` : 'Add vehicle'} submitLabel={v ? 'Save' : 'Add vehicle'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Registration" required maxLength={20} placeholder="KJA-123-XY" help={f.type === 'bicycle' ? 'No plate? Give it a name of your own' : undefined} {...bind('registrationNumber')} />
        <Select label="Type" required {...bind('type')}><option value="" disabled>Choose…</option>{VEHICLE_TYPES.map((k) => <option key={k} value={k}>{words(k)}</option>)}</Select>
      </div>
      <BranchField current={v?.branchId} value={f.branchId} onChange={(branchId) => set({ branchId })} />
      <div className="grid gap-4 sm:grid-cols-2">
        {make.show && <Input label="Make" required={make.required} maxLength={50} {...bind('make')} />}
        {make.show && <Input label="Model" required={make.required} maxLength={50} {...bind('model')} />}
        {year.show && <Input label="Year" required={year.required} type="number" min={1950} max={2100} {...bind('year')} />}
        {colour.show && <Input label="Colour" required={colour.required} maxLength={30} {...bind('colour')} />}
        {capacity.show && <Input label="Capacity" required={capacity.required} type="number" min={0} step="0.01" {...bind('capacity')} />}
        {capacity.show && <Input label="Capacity unit" required={capacity.required} maxLength={20} placeholder="kg, parcels" {...bind('capacityUnit')} />}
        {ownership.show && <Select label="Ownership" {...bind('ownership')}>
          <option value="owned">Owned</option>
          <option value="leased">Leased</option>
          <option value="external">External</option>
        </Select>}
        {odometer.show && <Input label="Odometer (km)" type="number" required min={v?.odometerKm ?? 0} help={v ? "Can't go down" : undefined} {...bind('odometerKm')} />}
      </div>
    </FormDrawer>
  );
}
