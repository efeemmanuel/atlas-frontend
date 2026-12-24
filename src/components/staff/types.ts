export interface Ref { id: string; name: string }
export interface Away { until: string | null; relief: string | null }
export interface Person {
  id: string; name: string; email: string; phone: string | null; jobTitle: string | null; staffNumber: string | null; startedOn: string | null; branchId: string | null;
  departmentId: string | null; department: string | null; teams: Ref[]; managerId: string | null; manager: string | null; reports: number; away: Away | null;
}
export interface Report { id: string; name: string; jobTitle: string | null; department: string | null; away: Away | null; under: number }
export interface Balance { typeId: string; name: string; paid: boolean; allowance: number | null; own: boolean; used: number; waiting: number; left: number | null }
export type LeaveStatus = 'waiting' | 'approved' | 'declined' | 'cancelled';
export interface LeaveRow { id: string; number: string; userId: string; name: string; jobTitle: string | null; department: string | null; type: string; startsOn: string; endsOn: string; days: number; status: LeaveStatus; relief: string | null; decidedByName: string | null; decidedAt: string | null; askedAt: string }
export interface Then { name: string; startsOn: string; endsOn: string | null }
export interface Leave {
  id: string; number: string; person: Ref; type: string; paid: boolean; startsOn: string; endsOn: string; firstEndsOn: string | null; days: number; backOn: string; relief: Ref | null; passWork: boolean;
  status: LeaveStatus; now: 'coming' | 'away' | 'over' | null; reason: string | null; reasonHidden: boolean; decidedBy: Ref | null; decidedAt: string | null; decisionNote: string | null; askedAt: string;
  waitingFor: string[]; balance: Balance | null; others: Then[]; mine: boolean; canDecide: boolean; canCancel: boolean;
}
export interface PersonPage extends Person { reportsList: Report[]; balances: Balance[] | null; leave: LeaveRow[] | null; heads: { name: string; what: string }[]; isMe: boolean }
export interface Now {
  staff: boolean; today: string;
  out: { startsOn: string; endsOn: string | null; note: string | null; passWork: boolean; onLeave: boolean; leaveId: string | null; relief: Ref | null } | null;
  covering: { id: string; name: string; endsOn: string | null }[];
}
export interface MyTask { id: string; number: string; title: string; priority: string; status: string; dueDate: string | null; passedFrom: string | null }
export interface Mine {
  me: Person; now: Now; balances: Balance[]; leave: LeaveRow[]; toDecide: LeaveRow[]; reports: Report[]; under: number; awayNear: { id: string; name: string; away: Away }[];
  coming: { id: string; startsOn: string; endsOn: string | null; leaveId: string | null }[]; tasks: MyTask[]; today: string;
}
export interface LeaveType { id: string; name: string; daysPerYear: number | null; paid: boolean; active: boolean }
export interface LeaveSetup { workDays: number[]; holidays: { date: string; name: string }[]; reliefRequired: boolean; types: LeaveType[] }
export interface Department { id: string; name: string; description: string | null; headId: string | null; head: string | null; people: number; away: number }
export interface Team { id: string; name: string; description: string | null; departmentId: string | null; leadId: string | null; lead: string | null; members: Ref[] }
export interface Places { departments: Department[]; teams: Team[] }
