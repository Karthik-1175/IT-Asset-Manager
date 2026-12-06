import { Badge } from '@/components/ui/badge';

const STATUS_META = {
  AVAILABLE: { label: 'Available', variant: 'available' },
  ASSIGNED: { label: 'Assigned', variant: 'assigned' },
  RETURNED: { label: 'Returned', variant: 'returned' },
  IN_REPAIR: { label: 'In Repair', variant: 'in_repair' },
  RETIRED: { label: 'Retired', variant: 'retired' },
};

export function AssetStatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, variant: 'outline' };
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
