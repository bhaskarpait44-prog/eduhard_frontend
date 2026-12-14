import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Plus,
  ArrowRightLeft,
} from 'lucide-react';
import libraryApi from '../../api/libraryApi';
import useToast from '../../hooks/useToast';
import usePageTitle from '../../hooks/usePageTitle';
import { formatDate } from '../../utils/helpers';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import TableSkeleton from '../../components/ui/TableSkeleton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import IssueBookModal from '../../components/library/IssueBookModal';

const STATUS_OPTIONS = [
  { label: 'All Status', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Ready for Pickup', value: 'ready' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'Expired', value: 'expired' },
];

const BORROWER_OPTIONS = [
  { label: 'All Borrowers', value: '' },
  { label: 'Students', value: 'student' },
  { label: 'Teachers', value: 'teacher' },
  { label: 'Staff', value: 'staff' },
];

const getStatusBadge = (status) => {
  switch (status) {
    case 'pending':   return <Badge variant="primary">Waitlist</Badge>;
    case 'ready':     return <Badge variant="success">Ready for Pickup</Badge>;
    case 'completed': return <Badge variant="ghost">Fulfilled</Badge>;
    case 'cancelled': return <Badge variant="ghost">Cancelled</Badge>;
    case 'expired':   return <Badge variant="danger">Expired</Badge>;
    default:          return <Badge variant="ghost">{status}</Badge>;
  }
};

const getBorrowerName = (res) => {
  if (res.borrower_name && res.borrower_name !== '—') {
    return res.borrower_name;
  }
  if (res.borrower_type === 'student' && res.studentBorrower) {
    return `${res.studentBorrower.first_name} ${res.studentBorrower.last_name}`.trim();
  }
  if (res.borrower_type === 'teacher' && res.teacherBorrower) {
    return `${res.teacherBorrower.first_name} ${res.teacherBorrower.last_name}`.trim();
  }
  if (res.borrower_type === 'staff' && res.staffBorrower) {
    return res.staffBorrower.name;
  }
  return '—';
};

const getBorrowerIdentifier = (res) => {
  if (res.borrower_identifier) {
    return res.borrower_identifier;
  }
  if (res.borrower_type === 'student' && res.studentBorrower) {
    return res.studentBorrower.admission_no || 'Student';
  }
  if (res.borrower_type === 'teacher' && res.teacherBorrower) {
    return res.teacherBorrower.email || 'Teacher';
  }
  if (res.borrower_type === 'staff' && res.staffBorrower) {
    return res.staffBorrower.email || 'Staff';
  }
  return res.borrower_type;
};

const ReservationsPage = () => {
  usePageTitle('Reservations Queue');
  const { toastSuccess, toastError } = useToast();

  const [reservations, setReservations] = useState([]);
  const [summary, setSummary] = useState({
    pending: 0,
    ready: 0,
    expired: 0,
    completed: 0,
    cancelled: 0,
    expiring_soon: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [borrowerType, setBorrowerType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [bulkCancelLoading, setBulkCancelLoading] = useState(false);

  const [confirmClearExpired, setConfirmClearExpired] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const [modalState, setModalState] = useState({
    open: false,
    mode: 'reserve',
    book: null,
    borrower: null,
  });
  const [modalLoading, setModalLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchReservations = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await libraryApi.getReservations({
        status,
        borrower_type: borrowerType,
        search: debouncedSearch,
        page,
        limit: 15,
      });
      setReservations(data.reservations || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err) {
      toastError(err.message || 'Failed to load reservations.');
    } finally {
      setLoading(false);
    }
  }, [status, borrowerType, debouncedSearch, page, toastError]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const handleMarkReady = async (id) => {
    setActionLoadingId(id);
    try {
      const { message } = await libraryApi.markReservationReady(id);
      toastSuccess(message || 'Reservation marked as ready for pickup.');
      fetchReservations();
    } catch (err) {
      toastError(err.message || 'Failed to mark reservation as ready.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setActionLoadingId(cancelTarget.id);
    try {
      const res = await libraryApi.cancelReservation(cancelTarget.id);
      toastSuccess(res.message || 'Reservation cancelled.');
      setCancelTarget(null);
      fetchReservations();
    } catch (err) {
      toastError(err.message || 'Failed to cancel reservation.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmClearExpired = async () => {
    setBulkCancelLoading(true);
    try {
      const res = await libraryApi.clearExpiredReservations();
      toastSuccess(res.message || 'Expired reservations cleared.');
      setConfirmClearExpired(false);
      fetchReservations();
    } catch (err) {
      toastError(err.message || 'Failed to clear expired reservations.');
    } finally {
      setBulkCancelLoading(false);
    }
  };

  const handleModalSubmit = async (formData) => {
    setModalLoading(true);
    try {
      if (modalState.mode === 'reserve') {
        await libraryApi.createReservation(formData);
        toastSuccess('Book reserved successfully.');
      } else {
        await libraryApi.issueBook(formData);
        toastSuccess('Book issued successfully.');
      }
      setModalState({ open: false, mode: 'reserve', book: null, borrower: null });
      fetchReservations();
    } catch (err) {
      toastError(err.message || `Failed to ${modalState.mode === 'reserve' ? 'create reservation' : 'issue book'}.`);
    } finally {
      setModalLoading(false);
    }
  };

  const toggleQuickStatus = (targetStatus) => {
    setStatus((prev) => (prev === targetStatus ? '' : targetStatus));
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Reservation Queue</h1>
          <p className="text-text-muted">
            Manage book reservation requests · {total} matching reservation{total !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setModalState({ open: true, mode: 'reserve', book: null, borrower: null })}
            icon={Plus}
          >
            New Reservation
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setConfirmClearExpired(true)}
            loading={bulkCancelLoading}
            icon={XCircle}
          >
            Clear Expired
          </Button>
          <Button variant="secondary" size="sm" onClick={fetchReservations} icon={RefreshCw}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => toggleQuickStatus('pending')}
          className={`text-left p-4 rounded-2xl border transition-all ${
            status === 'pending'
              ? 'bg-brand/10 border-brand'
              : 'bg-surface border-border hover:bg-surface-raised'
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Waitlist</p>
          <p className="text-2xl font-black text-text-primary mt-1">{summary.pending}</p>
        </button>

        <button
          type="button"
          onClick={() => toggleQuickStatus('ready')}
          className={`text-left p-4 rounded-2xl border transition-all ${
            status === 'ready'
              ? 'bg-emerald-500/10 border-emerald-500'
              : 'bg-surface border-border hover:bg-surface-raised'
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Ready for Pickup</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{summary.ready}</p>
        </button>

        <button
          type="button"
          onClick={() => toggleQuickStatus('ready')}
          className="text-left p-4 rounded-2xl border bg-surface border-border hover:bg-surface-raised transition-all"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Expiring (&lt;24h)</p>
          <p className={`text-2xl font-black mt-1 ${summary.expiring_soon > 0 ? 'text-amber-600' : 'text-text-primary'}`}>
            {summary.expiring_soon}
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleQuickStatus('expired')}
          className={`text-left p-4 rounded-2xl border transition-all ${
            status === 'expired'
              ? 'bg-red-500/10 border-red-500'
              : 'bg-surface border-border hover:bg-surface-raised'
          }`}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Expired Holds</p>
          <p className={`text-2xl font-black mt-1 ${summary.expired > 0 ? 'text-red-500' : 'text-text-primary'}`}>
            {summary.expired}
          </p>
        </button>
      </div>

      {/* Filters & Table */}
      <div className="bg-surface border border-border rounded-[28px] p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Input
            label="Search Book or Borrower"
            placeholder="Title, author, ISBN, name, admission no..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            icon={Search}
          />
          <Select
            label="Filter by Status"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Filter by Borrower Type"
            options={BORROWER_OPTIONS}
            value={borrowerType}
            onChange={(e) => {
              setBorrowerType(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : reservations.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted">Book</th>
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted">Borrower</th>
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted text-center">Queue #</th>
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted">Reserved On</th>
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted">Hold Expires</th>
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted text-center">Status</th>
                  <th className="py-4 px-3 text-xs font-black uppercase tracking-widest text-text-muted text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((res) => {
                  const availableCopies = res.book?.available_copies ?? 0;
                  const canIssueNow =
                    res.status === 'ready' || (res.status === 'pending' && availableCopies > 0);
                  const borrowerName = getBorrowerName(res);
                  const borrowerIdentifier = getBorrowerIdentifier(res);

                  return (
                    <tr
                      key={res.id}
                      className={`border-b border-border hover:bg-surface-raised transition-colors ${
                        res.status === 'expired' ? 'opacity-60' : ''
                      }`}
                    >
                      {/* Book */}
                      <td className="py-4 px-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-11 rounded bg-surface-raised border border-border flex items-center justify-center shrink-0">
                            <BookOpen size={14} className="text-text-muted opacity-50" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-text-primary truncate max-w-[180px]">
                              {res.book?.title || '—'}
                            </p>
                            <p className="text-xs text-text-muted truncate">{res.book?.author}</p>
                            <p className="text-[10px] text-text-muted mt-0.5">
                              {availableCopies} {availableCopies === 1 ? 'copy' : 'copies'} on shelf
                              {res.status === 'ready' ? ' · 1 held for borrower' : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Borrower */}
                      <td className="py-4 px-3">
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-text-primary">{borrowerName}</span>
                          <span className="text-xs text-text-muted">{borrowerIdentifier}</span>
                          <span className="text-[10px] uppercase tracking-wider text-text-muted mt-0.5 font-bold">
                            {res.borrower_type}
                          </span>
                        </div>
                      </td>

                      {/* True Queue position */}
                      <td className="py-4 px-3 text-center">
                        {res.status === 'pending' && res.queue_position ? (
                          <div className="w-8 h-8 rounded-full bg-brand/10 border border-brand/30 flex items-center justify-center mx-auto">
                            <span className="text-xs font-black text-brand">
                              #{res.queue_position}
                            </span>
                          </div>
                        ) : res.status === 'ready' ? (
                          <span className="text-[11px] font-bold text-emerald-600 uppercase">Held</span>
                        ) : (
                          <span className="text-xs text-text-muted">—</span>
                        )}
                      </td>

                      {/* Reserved on */}
                      <td className="py-4 px-3 text-sm text-text-secondary">
                        {formatDate(res.reservation_date)}
                      </td>

                      {/* Expires at */}
                      <td className="py-4 px-3 text-sm">
                        {res.expires_at ? (
                          <span className={new Date(res.expires_at) < new Date() ? 'text-red-500 font-bold' : 'text-text-secondary'}>
                            {formatDate(res.expires_at)}
                          </span>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-3 text-center">
                        {getStatusBadge(res.status)}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {res.status === 'pending' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-emerald-600 hover:bg-emerald-50 font-black text-[10px] uppercase tracking-widest"
                              onClick={() => handleMarkReady(res.id)}
                              loading={actionLoadingId === res.id}
                              disabled={availableCopies <= 0}
                              title={
                                availableCopies <= 0
                                  ? 'No copies available on shelf right now'
                                  : 'Hold 1 copy and notify borrower for 2-day pickup'
                              }
                              icon={CheckCircle2}
                            >
                              Mark Ready
                            </Button>
                          )}
                          {canIssueNow && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-brand hover:bg-brand/10 font-black text-[10px] uppercase tracking-widest"
                              onClick={() =>
                                setModalState({
                                  open: true,
                                  mode: 'issue',
                                  book: res.book,
                                  borrower: {
                                    id: res.borrower_id,
                                    borrower_type: res.borrower_type,
                                    name: borrowerName,
                                    identifier: borrowerIdentifier,
                                  },
                                })
                              }
                              icon={ArrowRightLeft}
                            >
                              Issue
                            </Button>
                          )}
                          {(res.status === 'pending' || res.status === 'ready') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-500 hover:bg-red-50"
                              onClick={() => setCancelTarget(res)}
                              loading={actionLoadingId === res.id}
                              title="Cancel reservation"
                              icon={XCircle}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No reservations found"
            description="There are no reservations matching your current filters."
          />
        )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <Button variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="flex items-center px-4 text-sm">
              Page {page} of {totalPages}
            </span>
            <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        )}
      </div>

      {/* Create Reservation / Quick Issue Modal */}
      <IssueBookModal
        open={modalState.open}
        mode={modalState.mode}
        preSelectedBook={modalState.book}
        preSelectedBorrower={modalState.borrower}
        onClose={() => setModalState({ open: false, mode: 'reserve', book: null, borrower: null })}
        onSubmit={handleModalSubmit}
        loading={modalLoading}
      />

      {/* Cancel Confirmation */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={Boolean(cancelTarget && actionLoadingId === cancelTarget.id)}
        title="Cancel Reservation?"
        description={
          cancelTarget?.status === 'ready'
            ? `This reservation for "${cancelTarget.book?.title}" currently has a copy held for ${getBorrowerName(cancelTarget)}. Cancelling will immediately pass that copy to the next person waiting or return it to shelf stock.`
            : `Remove ${cancelTarget ? getBorrowerName(cancelTarget) : 'this borrower'} from the waitlist for "${cancelTarget?.book?.title || 'this book'}"?`
        }
        confirmLabel="Cancel Reservation"
        variant="danger"
      />

      {/* Clear Expired Confirmation */}
      <ConfirmDialog
        open={confirmClearExpired}
        onClose={() => setConfirmClearExpired(false)}
        onConfirm={handleConfirmClearExpired}
        loading={bulkCancelLoading}
        title="Clear Expired Holds?"
        description="Any overdue pickup holds will first be expired (freeing their copies or promoting the next waitlist borrower), and all expired entries will be marked cancelled."
        confirmLabel="Clear Expired"
        variant="danger"
      />
    </div>
  );
};

export default ReservationsPage;
