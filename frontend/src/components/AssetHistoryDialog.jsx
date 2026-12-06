import { ArrowRight, Clock, User } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AssetStatusBadge } from '@/components/AssetStatusBadge';

function formatTimestamp(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

export function AssetHistoryDialog({
  open,
  onOpenChange,
  assetDetail,
  loading,
  error,
}) {
  const history = assetDetail?.history || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="left-auto right-0 top-0 h-full max-h-screen w-full max-w-lg translate-x-0 translate-y-0 rounded-none border-l sm:rounded-l-xl flex flex-col">
        <DialogHeader className="border-b pb-4">
          <DialogTitle>Asset Lifecycle History</DialogTitle>
          <DialogDescription>
            {assetDetail
              ? `${assetDetail.asset_tag} • ${assetDetail.name} (${assetDetail.serial_number})`
              : 'Loading asset audit timeline...'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4 pr-1">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading history...</p>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No lifecycle events recorded yet.
            </p>
          ) : (
            <ol className="relative ml-3 space-y-6 border-l border-slate-200 pl-6">
              {history.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[31px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-primary bg-background" />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      {entry.action.replaceAll('_', ' ')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatTimestamp(entry.created_at)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {entry.from_status ? (
                      <>
                        <AssetStatusBadge status={entry.from_status} />
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      </>
                    ) : null}
                    <AssetStatusBadge status={entry.to_status} />
                  </div>

                  {entry.employee_name && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      {entry.employee_name}
                    </p>
                  )}

                  {entry.remarks && (
                    <p className="mt-1.5 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 border">
                      {entry.remarks}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
