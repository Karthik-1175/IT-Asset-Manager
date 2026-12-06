import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';

const ACTION_CONFIG = {
  repair: {
    title: 'Send Asset to Repair',
    description: (asset) =>
      `Move ${asset.asset_tag} (${asset.name}) to In Repair status.`,
    confirmLabel: 'Send to Repair',
    variant: 'default',
    placeholder: 'Describe the issue or repair ticket details...',
  },
  completeRepair: {
    title: 'Complete Repair',
    description: (asset) =>
      `Mark repair as completed for ${asset.asset_tag} (${asset.name}) and return it to Available inventory.`,
    confirmLabel: 'Mark Available',
    variant: 'default',
    placeholder: 'Summary of repair work completed...',
  },
  retire: {
    title: 'Retire Asset',
    description: (asset) =>
      `Permanently retire ${asset.asset_tag} (${asset.name}). Retired assets can no longer be assigned or repaired.`,
    confirmLabel: 'Confirm Retirement',
    variant: 'destructive',
    placeholder: 'Reason for retirement (e.g. end of life, damaged beyond repair)...',
  },
};

export function RemarksActionDialog({
  open,
  onOpenChange,
  mode,
  asset,
  onSubmit,
  submitting,
  error,
}) {
  const [remarks, setRemarks] = useState('');
  const config = ACTION_CONFIG[mode] || ACTION_CONFIG.repair;

  useEffect(() => {
    if (open) {
      setRemarks('');
    }
  }, [open, mode, asset]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ remarks });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{config.title}</DialogTitle>
          <DialogDescription>
            {asset ? config.description(asset) : ''}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="action_remarks">Remarks</Label>
            <Textarea
              id="action_remarks"
              placeholder={config.placeholder}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              disabled={submitting}
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant={config.variant} disabled={submitting}>
              {submitting ? 'Processing...' : config.confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
