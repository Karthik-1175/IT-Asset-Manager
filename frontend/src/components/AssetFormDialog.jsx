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

const EMPTY_FORM = {
  asset_tag: '',
  name: '',
  category: '',
  serial_number: '',
  notes: '',
};

export function AssetFormDialog({
  open,
  onOpenChange,
  asset,
  onSubmit,
  submitting,
  error,
}) {
  const isEditing = Boolean(asset);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (open) {
      setForm(
        asset
          ? {
              asset_tag: asset.asset_tag || '',
              name: asset.name || '',
              category: asset.category || '',
              serial_number: asset.serial_number || '',
              notes: asset.notes || '',
            }
          : EMPTY_FORM
      );
    }
  }, [open, asset]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Asset' : 'Add New Asset'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? `Update details for ${asset.asset_tag}.`
              : 'Register a new IT asset into inventory. New assets start as Available.'}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="asset_tag">Asset Tag</Label>
              <Input
                id="asset_tag"
                placeholder="e.g. AST-1004"
                value={form.asset_tag}
                onChange={handleChange('asset_tag')}
                disabled={isEditing || submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="serial_number">Serial Number</Label>
              <Input
                id="serial_number"
                placeholder="e.g. SN-99402"
                value={form.serial_number}
                onChange={handleChange('serial_number')}
                disabled={isEditing || submitting}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="name">Asset Name</Label>
            <Input
              id="name"
              placeholder='e.g. MacBook Pro 14"'
              value={form.name}
              onChange={handleChange('name')}
              disabled={submitting}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
            <Input
              id="category"
              placeholder="e.g. Laptop, Monitor, Peripheral"
              value={form.category}
              onChange={handleChange('category')}
              disabled={submitting}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Hardware specs, warranty info, or remarks..."
              value={form.notes}
              onChange={handleChange('notes')}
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
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Asset'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
