import { ActivityList } from '@/components/platform/activity-list';
import { PageHeader } from '@/components/ui';

export default function ActivityPage() {
  return (
    <div>
      <PageHeader title="Activity" subtitle="Everything platform admins did, here and inside businesses" />
      <ActivityList />
    </div>
  );
}
