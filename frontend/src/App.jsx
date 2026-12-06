import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  History,
  Laptop,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  assignAsset,
  clearAuthSession,
  completeAssetRepair,
  createAsset,
  fetchAssetDetail,
  fetchAssets,
  fetchCurrentAdmin,
  getAuthToken,
  getStoredUser,
  retireAsset,
  returnAsset,
  sendAssetToRepair,
  setAuthSession,
  setUnauthorizedHandler,
  updateAsset,
} from '@/api/assets';
import { AssetFormDialog } from '@/components/AssetFormDialog';
import { AssetHistoryDialog } from '@/components/AssetHistoryDialog';
import { AssetStatusBadge } from '@/components/AssetStatusBadge';
import { AssignAssetDialog } from '@/components/AssignAssetDialog';
import { LoginPage } from '@/components/LoginPage';
import { RemarksActionDialog } from '@/components/RemarksActionDialog';
import { ReturnAssetDialog } from '@/components/ReturnAssetDialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'IN_REPAIR', label: 'In Repair' },
  { value: 'RETIRED', label: 'Retired' },
];

export default function App() {
  const [authUser, setAuthUser] = useState(() =>
    getAuthToken() ? getStoredUser() : null
  );
  const [authNotice, setAuthNotice] = useState(null);

  const [assets, setAssets] = useState([]);
  const [allAssets, setAllAssets] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [bannerError, setBannerError] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const [formDialog, setFormDialog] = useState({ open: false, asset: null });
  const [assignDialog, setAssignDialog] = useState({ open: false, asset: null });
  const [returnDialog, setReturnDialog] = useState({ open: false, asset: null });
  const [remarksDialog, setRemarksDialog] = useState({
    open: false,
    mode: 'repair',
    asset: null,
  });
  const [historyDialog, setHistoryDialog] = useState({
    open: false,
    detail: null,
    loading: false,
    error: null,
  });

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState(null);

  const handleLogout = useCallback((notice = null) => {
    clearAuthSession();
    setAuthUser(null);
    setAssets([]);
    setAllAssets([]);
    setBannerError(null);
    setToastMessage(null);
    setAuthNotice(notice);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((message) => {
      handleLogout(message || 'Session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [handleLogout]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    fetchCurrentAdmin()
      .then((res) => {
        if (res?.user) {
          setAuthSession(token, res.user);
          setAuthUser(res.user);
        }
      })
      .catch(() => {
        // 401 is handled by setUnauthorizedHandler
      });
  }, []);

  const handleLoginSuccess = ({ token, user }) => {
    setAuthSession(token, user);
    setAuthNotice(null);
    setAuthUser(user);
  };

  const showToast = useCallback((message) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const loadData = useCallback(async () => {
    if (!authUser) return;
    setLoading(true);
    setBannerError(null);
    try {
      const [filtered, unfiltered] = await Promise.all([
        fetchAssets({ status: statusFilter, search: searchQuery }),
        fetchAssets(),
      ]);
      setAssets(filtered);
      setAllAssets(unfiltered);
    } catch (err) {
      setBannerError(err.message || 'Failed to load assets from server');
    } finally {
      setLoading(false);
    }
  }, [authUser, statusFilter, searchQuery]);

  useEffect(() => {
    if (!authUser) return undefined;
    const debounce = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(debounce);
  }, [authUser, loadData]);

  const summary = useMemo(() => {
    const counts = {
      total: allAssets.length,
      available: 0,
      assigned: 0,
      inRepair: 0,
      retired: 0,
    };
    for (const item of allAssets) {
      if (item.status === 'AVAILABLE') counts.available += 1;
      else if (item.status === 'ASSIGNED') counts.assigned += 1;
      else if (item.status === 'IN_REPAIR') counts.inRepair += 1;
      else if (item.status === 'RETIRED') counts.retired += 1;
    }
    return counts;
  }, [allAssets]);

  if (!authUser) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        initialNotice={authNotice}
      />
    );
  }

  const openFormModal = (asset = null) => {
    setModalError(null);
    setFormDialog({ open: true, asset });
  };

  const openAssignModal = (asset) => {
    setModalError(null);
    setAssignDialog({ open: true, asset });
  };

  const openReturnModal = (asset) => {
    setModalError(null);
    setReturnDialog({ open: true, asset });
  };

  const openRemarksModal = (mode, asset) => {
    setModalError(null);
    setRemarksDialog({ open: true, mode, asset });
  };

  const openHistoryDrawer = async (asset) => {
    setHistoryDialog({
      open: true,
      detail: { ...asset, history: [] },
      loading: true,
      error: null,
    });
    try {
      const detail = await fetchAssetDetail(asset.id);
      setHistoryDialog({
        open: true,
        detail,
        loading: false,
        error: null,
      });
    } catch (err) {
      setBannerError(err.message || 'Failed to load asset history');
      setHistoryDialog({
        open: true,
        detail: asset,
        loading: false,
        error: err.message || 'Failed to load asset history',
      });
    }
  };

  const handleSaveAsset = async (form) => {
    setSubmitting(true);
    setModalError(null);
    try {
      if (formDialog.asset) {
        await updateAsset(formDialog.asset.id, {
          name: form.name,
          category: form.category,
          notes: form.notes,
        });
        showToast(`Updated ${formDialog.asset.asset_tag}`);
      } else {
        const created = await createAsset(form);
        showToast(`Created asset ${created.asset_tag}`);
      }
      setFormDialog({ open: false, asset: null });
      await loadData();
    } catch (err) {
      setModalError(err.message);
      setBannerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignSubmit = async (payload) => {
    if (!assignDialog.asset) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await assignAsset(assignDialog.asset.id, payload);
      showToast(
        `Assigned ${assignDialog.asset.asset_tag} to ${payload.employee_name}`
      );
      setAssignDialog({ open: false, asset: null });
      await loadData();
    } catch (err) {
      setModalError(err.message);
      setBannerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnSubmit = async (payload) => {
    if (!returnDialog.asset) return;
    setSubmitting(true);
    setModalError(null);
    try {
      await returnAsset(returnDialog.asset.id, payload);
      showToast(`Returned ${returnDialog.asset.asset_tag}`);
      setReturnDialog({ open: false, asset: null });
      await loadData();
    } catch (err) {
      setModalError(err.message);
      setBannerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemarksSubmit = async ({ remarks }) => {
    const { mode, asset } = remarksDialog;
    if (!asset) return;
    setSubmitting(true);
    setModalError(null);
    try {
      if (mode === 'repair') {
        await sendAssetToRepair(asset.id, { remarks });
        showToast(`${asset.asset_tag} sent to repair`);
      } else if (mode === 'completeRepair') {
        await completeAssetRepair(asset.id, { remarks });
        showToast(`Completed repair for ${asset.asset_tag}`);
      } else if (mode === 'retire') {
        await retireAsset(asset.id, { remarks });
        showToast(`Retired ${asset.asset_tag}`);
      }
      setRemarksDialog({ open: false, mode: 'repair', asset: null });
      await loadData();
    } catch (err) {
      setModalError(err.message);
      setBannerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderActions = (asset) => {
    const { status } = asset;

    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {(status === 'AVAILABLE' || status === 'RETURNED') && (
          <>
            <Button
              size="sm"
              variant="default"
              onClick={() => openAssignModal(asset)}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Assign
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => openRemarksModal('repair', asset)}
            >
              <Wrench className="h-3.5 w-3.5" />
              Send to Repair
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => openRemarksModal('retire', asset)}
            >
              <Archive className="h-3.5 w-3.5" />
              Retire
            </Button>
          </>
        )}

        {status === 'ASSIGNED' && (
          <Button
            size="sm"
            variant="default"
            onClick={() => openReturnModal(asset)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Return
          </Button>
        )}

        {status === 'IN_REPAIR' && (
          <>
            <Button
              size="sm"
              variant="default"
              onClick={() => openRemarksModal('completeRepair', asset)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Complete Repair
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => openRemarksModal('retire', asset)}
            >
              <Archive className="h-3.5 w-3.5" />
              Retire
            </Button>
          </>
        )}

        {status !== 'RETIRED' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => openFormModal(asset)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
        )}

        <Button
          size="sm"
          variant="ghost"
          onClick={() => openHistoryDrawer(asset)}
        >
          <History className="h-3.5 w-3.5" />
          History
        </Button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Laptop className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                IT Asset Lifecycle Manager
              </h1>
              <p className="text-sm text-muted-foreground">
                Track hardware inventory, employee assignments, repairs, and full audit history
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg border bg-slate-50 px-3 py-1.5">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-slate-800">
                {authUser.full_name}
              </span>
              <Badge variant="assigned">{authUser.role}</Badge>
            </div>

            <Button variant="outline" onClick={loadData} disabled={loading}>
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button onClick={() => openFormModal(null)}>
              <Plus className="h-4 w-4" />
              Add Asset
            </Button>
            <Button variant="outline" onClick={() => handleLogout(null)}>
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {bannerError && (
          <Alert variant="destructive" className="pr-10">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{bannerError}</AlertDescription>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="absolute right-3 top-3 rounded p-1 text-red-700 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </Alert>
        )}

        {toastMessage && (
          <Alert variant="success" className="pr-10">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Success</AlertTitle>
            <AlertDescription>{toastMessage}</AlertDescription>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="absolute right-3 top-3 rounded p-1 text-emerald-700 hover:bg-emerald-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </Alert>
        )}

        {/* Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground">
                Total Assets
              </CardTitle>
              <Package className="h-4 w-4 text-slate-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground">Available</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-700">
                {summary.available}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground">Assigned</CardTitle>
              <UserCheck className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-700">
                {summary.assigned}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground">In Repair</CardTitle>
              <Wrench className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-700">
                {summary.inRepair}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-muted-foreground">Retired</CardTitle>
              <Archive className="h-4 w-4 text-slate-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-700">
                {summary.retired}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Search & Status Filter Bar */}
        <Card>
          <CardContent className="pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by asset tag, name, serial number, or assigned employee..."
                  className="pl-9"
                />
              </div>

              <div className="w-full sm:w-52">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_FILTERS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(statusFilter !== 'ALL' || searchQuery !== '') && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setStatusFilter('ALL');
                    setSearchQuery('');
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Asset Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                  <TableHead>Asset Tag</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Serial Number</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assigned Employee</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && assets.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Loading assets...
                    </TableCell>
                  </TableRow>
                ) : assets.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-32 text-center text-muted-foreground"
                    >
                      No assets match the current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  assets.map((asset) => (
                    <TableRow key={asset.id}>
                      <TableCell className="font-mono text-xs font-semibold text-slate-900">
                        {asset.asset_tag}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900">
                          {asset.name}
                        </div>
                        {asset.notes && (
                          <div className="max-w-xs truncate text-xs text-muted-foreground">
                            {asset.notes}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {asset.category}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {asset.serial_number}
                      </TableCell>
                      <TableCell>
                        <AssetStatusBadge status={asset.status} />
                      </TableCell>
                      <TableCell className="text-slate-700">
                        {asset.assigned_to || (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {renderActions(asset)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>

      {/* Modals & History Drawer */}
      <AssetFormDialog
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((prev) => ({ ...prev, open }))}
        asset={formDialog.asset}
        onSubmit={handleSaveAsset}
        submitting={submitting}
        error={modalError}
      />

      <AssignAssetDialog
        open={assignDialog.open}
        onOpenChange={(open) => setAssignDialog((prev) => ({ ...prev, open }))}
        asset={assignDialog.asset}
        onSubmit={handleAssignSubmit}
        submitting={submitting}
        error={modalError}
      />

      <ReturnAssetDialog
        open={returnDialog.open}
        onOpenChange={(open) => setReturnDialog((prev) => ({ ...prev, open }))}
        asset={returnDialog.asset}
        onSubmit={handleReturnSubmit}
        submitting={submitting}
        error={modalError}
      />

      <RemarksActionDialog
        open={remarksDialog.open}
        onOpenChange={(open) => setRemarksDialog((prev) => ({ ...prev, open }))}
        mode={remarksDialog.mode}
        asset={remarksDialog.asset}
        onSubmit={handleRemarksSubmit}
        submitting={submitting}
        error={modalError}
      />

      <AssetHistoryDialog
        open={historyDialog.open}
        onOpenChange={(open) => setHistoryDialog((prev) => ({ ...prev, open }))}
        assetDetail={historyDialog.detail}
        loading={historyDialog.loading}
        error={historyDialog.error}
      />
    </div>
  );
}
