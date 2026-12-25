/** Add or edit a vehicle. */
'use client';
import { FormDrawer, Input, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { words } from '@/lib/format';
import { number, text, useForm, useSave } from '@/lib/records';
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
    kmPerLitre: v?.kmPerLitre?.toString() ?? '',
  });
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
        kmPerLitre: number(f.kmPerLitre),
      };
      const saved = await api<Vehicle>(v ? `/vehicles/${v.id}` : '/vehicles', { method: v ? 'PATCH' : 'POST', body });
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
        <Input label="Make" maxLength={50} {...bind('make')} />
        <Input label="Model" maxLength={50} {...bind('model')} />
        <Input label="Year" type="number" min={1950} max={2100} {...bind('year')} />
        <Input label="Colour" maxLength={30} {...bind('colour')} />
        <Input label="Capacity" type="number" min={0} step="0.01" {...bind('capacity')} />
        <Input label="Capacity unit" maxLength={20} placeholder="tonnes, litres, pallets" {...bind('capacityUnit')} />
        <Select label="Ownership" {...bind('ownership')}>
          <option value="owned">Owned</option>
          <option value="leased">Leased</option>
          <option value="external">External</option>
        </Select>
        <Input label="Km on a litre of fuel" type="number" min={0.5} max={99} step="0.1" help="To check the fuel of each trip. Leave empty and Atlas learns it." {...bind('kmPerLitre')} />
        <Input label="Odometer (km)" type="number" required min={v?.odometerKm ?? 0} help={v ? "Can't go down" : undefined} {...bind('odometerKm')} />
      </div>
    </FormDrawer>
  );
}
