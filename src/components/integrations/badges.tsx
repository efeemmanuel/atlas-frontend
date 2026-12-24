/** Two answers about a service: is it used, and does it work. */
import { Badge } from '@/components/ui';
import { Connection, Service } from './types';

export function UseBadge({ service: x }: { service: Service }) {
  if (x.connection?.live) return <Badge tone="ok">In use</Badge>;
  if (x.atlasDefault) return <Badge tone="info">Provided by Atlas</Badge>;
  return x.connection ? <Badge>Not in use</Badge> : <Badge>Not connected</Badge>;
}

export function HealthBadge({ connection: c }: { connection: Connection }) {
  return c.lastTestOk === null ? <Badge tone="warn">Not tested</Badge> : c.lastTestOk ? <Badge tone="ok">Working</Badge> : <Badge tone="bad">Not working</Badge>;
}
