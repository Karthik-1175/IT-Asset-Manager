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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function ReturnAssetDialog({
  open,
  onOpenChange,
  asset,
  onSubmit,
  submitting,
  error,
}) {
  const [conditionStatus, setConditionStatus] = useState('AVAILABLE');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (open) {
      setConditionStatus('AVAILABLE');
      setRemarks('');
    }
  }, [open, asset]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ condition_status: conditionStatus, remarks });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Return Asset</DialogTitle>
          <DialogDescription>
            {asset
              ? `Return ${asset.asset_tag} (${asset.name}) from ${asset.assigned_to || 'employee'}.`
              : ''}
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
            <Label htmlFor="condition_status">Return Condition</Label>
            <Select
              value={conditionStatus}
              onValueChange={setConditionStatus}
              disabled={submitting}
            >
              <SelectTrigger id="condition_status">
                <SelectValue placeholder="Select condition status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AVAILABLE">
                  Available (Good condition, ready for reuse)
                </SelectItem>
                <SelectItem value="IN_REPAIR">
                  In Repair (Needs inspection or maintenance)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="return_remarks">Remarks</Label>
            <Textarea
              id="return_remarks"
              placeholder="Condition notes or issues reported..."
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
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Returning...' : 'Confirm Return'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
