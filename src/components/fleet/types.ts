/** What the vehicles and drivers API returns, as far as the screens use it. */
export const VEHICLE_TYPES = ['motorbike', 'tricycle', 'bicycle', 'car', 'van', 'pickup', 'bus', 'truck', 'trailer', 'tanker', 'other'];
/** How a driver works with the business. */
export const EMPLOYMENT = [
  { value: 'employee', label: 'Employee', about: 'You pay them a salary.' },
  { value: 'contractor', label: 'Contractor', about: 'You pay them for the work they do.' },
  { value: 'pays_for_vehicle', label: 'Pays for the vehicle', about: 'Uses your vehicle, finds their own jobs and pays you for it.' },
  { value: 'client', label: "Client's driver", about: 'Works for a client who has your vehicle.' },
];
export const employmentOf = (v: string) => EMPLOYMENT.find((e) => e.value === v)?.label ?? v;
/** Who is out now with which vehicle. A part this person may not see is missing. */
export interface OutNow { driver?: { id: string; name: string } | null; vehicle?: { id: string; registration: string; type: string } | null; deliveries?: number; clients?: string[]; /** On the way with passengers. */ trip?: { id: string; number: string; to: string; passengers: number } }

export interface Vehicle {
  id: string;
  branchId: string;
  code: string;
  registrationNumber: string;
  type: string;
  make: string | null;
  model: string | null;
  year: number | null;
  colour: string | null;
  capacity: number | null;
  capacityUnit: string | null;
  ownership: 'owned' | 'leased' | 'external';
  odometerKm: number;
  /** Km it should do on a litre; null = learned from its trips. */
  kmPerLitre: number | null;
  availability: 'available' | 'on_trip' | 'unavailable';
  status: 'active' | 'in_maintenance' | 'retired';
  /** The driver it is given to, on a trip or not. Missing: this person may not see drivers. */
  assigned?: { id: string; name: string; since: string } | null;
  now?: OutNow | null;
  /** Who it is given out to for money. Missing: this person may not see them. */
  given?: { id: string; to: 'driver' | 'client'; name: string; since: string; until: string | null } | null;
}

export interface VehicleDocument {
  id: string;
  documentTypeId: string;
  typeName: string | null;
  documentNumber: string | null;
  issuedAt: string | null;
  expiresAt: string;
  status: 'current' | 'replaced';
  expired: boolean;
}
export interface DocumentType { id: string; name: string; isRequired: boolean }

export interface Schedule {
  id: string;
  name: string;
  intervalDays: number | null;
  intervalKm: number | null;
  lastDoneAt: string;
  lastDoneKm: number;
  nextDueAt: string | null;
  nextDueKm: number | null;
}
export interface ServiceRecord {
  id: string;
  servicedAt: string;
  odometerKm: number;
  workDone: string;
  workshop: string | null;
  cost: number | null;
  currency: string;
}

export interface Driver {
  id: string;
  branchId: string;
  code: string;
  fullName: string;
  phone: string;
  email: string | null;
  licenceNumber: string;
  licenceClass: string | null;
  licenceIssuedAt: string | null;
  licenceExpiresAt: string;
  employmentType: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  availability: 'available' | 'on_trip' | 'off_duty';
  status: 'active' | 'suspended' | 'inactive';
  suspensionReason: string | null;
  /** The vehicle they are given. Missing: this person may not see vehicles. */
  assigned?: { id: string; registration: string; type: string; since: string } | null;
  now?: OutNow | null;
  /** The last 30 days, in the list only. */
  work?: { trips: number; onTime: number | null; failed: number; lastTripAt: string | null };
}

export const makeAndModel = (v: Vehicle) => [v.make, v.model, v.year].filter(Boolean).join(' ');
/** The one label that matters most: a vehicle in the workshop isn't "available". */
export const vehicleState = (v: Vehicle) => (v.status === 'active' ? v.availability : v.status);
export const driverState = (d: Driver) => (d.status === 'active' ? d.availability : d.status);
/** In a list of vehicles to choose from: a client has it, so think before sending it out for somebody else. */
export const withClient = (v: Vehicle) => (v.given?.to === 'client' ? ` · given out to ${v.given.name}` : '');
