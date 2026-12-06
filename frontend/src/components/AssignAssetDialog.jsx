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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function AssignAssetDialog({
  open,
  onOpenChange,
  asset,
  onSubmit,
  submitting,
  error,
}) {
  const [employeeName, setEmployeeName] = useState('');
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (open) {
      setEmployeeName('');
      setRemarks('');
    }
  }, [open, asset]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ employee_name: employeeName, remarks });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Asset</DialogTitle>
          <DialogDescription>
            {asset
              ? `Assign ${asset.asset_tag} (${asset.name}) to an employee.`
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
            <Label htmlFor="employee_name">Employee Name</Label>
            <Input
              id="employee_name"
              placeholder="e.g. Jane Doe"
              value={employeeName}
              onChange={(e) => setEmployeeName(e.target.value)}
              disabled={submitting}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign_remarks">Remarks</Label>
            <Textarea
              id="assign_remarks"
              placeholder="Optional handover notes..."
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
              {submitting ? 'Assigning...' : 'Confirm Assignment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
