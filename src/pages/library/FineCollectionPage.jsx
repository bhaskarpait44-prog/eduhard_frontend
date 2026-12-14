import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Wallet,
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
import StatCard from '../../components/ui/StatCard';
import Textarea from '../../components/ui/Textarea';
import Modal from '../../components/ui/Modal';

const FINE_STATUS_OPTIONS = [
  { label: 'All Status', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Waived', value: 'waived' },
];

const BORROWER_TYPE_OPTIONS = [
  { label: 'All Borrowers', value: '' },
  { label: 'Students', value: 'student' },
  { label: 'Teachers', value: 'teacher' },
  { label: 'Staff', value: 'staff' },
];

const formatRupees = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${Number.isInteger(num) ? num : num.toFixed(2).replace(/\.00$/, '')}`;
};

const getFineStatusBadge = (status) => {
  switch (status) {
    case 'pending': return <Badge variant="warning">Pending</Badge>;
    case 'paid':    return <Badge variant="success">Paid</Badge>;
    case 'waived':  return <Badge variant="ghost">Waived</Badge>;
    default:        return <Badge variant="ghost">{status}</Badge>;
  }
};

const FineCollectionPage = () => {
  usePageTitle('Fine Collection');
  const { toastSuccess, toastError } = useToast();

  const [fines, setFines] = useState([]);
  const [summary, setSummary] = useState({
    total_collected: 0,
    total_waived: 0,
    total_pending: 0,
    paid_count: 0,
    waived_count: 0,
    pending_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [fineStatus, setFineStatus] = useState('pending');
  const [borrowerType, setBorrowerType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [selectedFine, setSelectedFine] = useState(null);
  const [actionStatus, setActionStatus] = useState('paid');
  const [remarks, setRemarks] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchFines = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await libraryApi.getFines({
        page,
        fine_status: fineStatus,
        borrower_type: borrowerType,
        search: debouncedSearch,
        limit: 10,
      });
      setFines(data.fines || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      toastError(err.message || 'Failed to fetch fines.');
    } finally {
      setLoading(false);
    }
  }, [page, fineStatus, borrowerType, debouncedSearch, toastError]);

  const fetchSummary = useCallback(async () => {
    try {
      const { data } = await libraryApi.getFineSummary();
      if (data) setSummary(data);
    } catch (err) {
      console.error('Failed to fetch summary', err);
    }
  }, []);

  useEffect(() => {
    fetchFines();
  }, [fetchFines]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleAction = async (e) => {
    e.preventDefault();
    if (!selectedFine) return;
    setActionLoading(true);
    try {
      const res = await libraryApi.updateFineStatus(selectedFine.id, {
        fine_status: actionStatus,
        fine_remarks: remarks,
      });
      toastSuccess(res.message || `Fine marked as ${actionStatus}.`);
      setIsActionModalOpen(false);
      setSelectedFine(null);
      fetchFines();
      fetchSummary();
    } catch (err) {
      toastError(err.message || 'Failed to update fine status.');
    } finally {
      setActionLoading(false);
    }
  };

  const toggleStatusFilter = (target) => {
    setFineStatus((prev) => (prev === target ? '' : target));
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Fine Collection</h1>
          <p className="text-text-muted">
            Manage library penalty payments · {total} matching record{total !== 1 ? 's' : ''}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          onClick={() => {
            fetchFines();
            fetchSummary();
          }}
        >
          Refresh
        </Button>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => toggleStatusFilter('paid')}
          className={`text-left rounded-2xl transition-all ${
            fineStatus === 'paid' ? 'ring-2 ring-emerald-500' : 'hover:opacity-90'
          }`}
        >
          <StatCard
            label="Total Collected"
            value={formatRupees(summary.total_collected)}
            sub={`${summary.paid_count || 0} paid fine(s)`}
            icon={CheckCircle2}
            color="#16a34a"
          />
        </button>

        <button
          type="button"
          onClick={() => toggleStatusFilter('pending')}
          className={`text-left rounded-2xl transition-all ${
            fineStatus === 'pending' ? 'ring-2 ring-amber-500' : 'hover:opacity-90'
          }`}
        >
          <StatCard
            label="Total Pending"
            value={formatRupees(summary.total_pending)}
            sub={`${summary.pending_count || 0} awaiting collection`}
            icon={Clock}
            color="#ea580c"
          />
        </button>

        <button
          type="button"
          onClick={() => toggleStatusFilter('waived')}
          className={`text-left rounded-2xl transition-all ${
            fineStatus === 'waived' ? 'ring-2 ring-blue-500' : 'hover:opacity-90'
          }`}
        >
          <StatCard
            label="Total Waived"
            value={formatRupees(summary.total_waived)}
            sub={`${summary.waived_count || 0} waived fine(s)`}
            icon={Wallet}
            color="#2563eb"
          />
        </button>
      </div>

      {/* Filters & Table */}
      <div className="bg-surface border border-border rounded-[28px] p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="md:col-span-2">
            <Input
              label="Search Fines"
              placeholder="Search book, borrower name, admission no, or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              icon={Search}
            />
          </div>
          <Select
            label="Fine Status"
            options={FINE_STATUS_OPTIONS}
            value={fineStatus}
            onChange={(e) => {
              setFineStatus(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Borrower Type"
            options={BORROWER_TYPE_OPTIONS}
            value={borrowerType}
            onChange={(e) => {
              setBorrowerType(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : fines.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted">Borrower</th>
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted">Book</th>
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted">Dates</th>
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted">Fine Amount</th>
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted">Status</th>
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted">Remarks</th>
                  <th className="py-4 px-2 text-xs font-black uppercase tracking-widest text-text-muted text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {fines.map((fine) => (
                  <tr key={fine.id} className="border-b border-border hover:bg-surface-raised transition-colors">
                    <td className="py-4 px-2">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-text-primary">
                          {fine.borrower_name || '—'}
                        </span>
                        <span className="text-xs text-text-muted">
                          {fine.borrower_identifier || fine.borrower_type}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted mt-0.5">
                          {fine.borrower_type}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-text-primary">{fine.book_title || '—'}</span>
                        {fine.book_author && (
                          <span className="text-xs text-text-muted">{fine.book_author}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-2">
                      <div className="flex flex-col text-xs space-y-0.5">
                        <span className="text-red-500 font-medium">Due: {formatDate(fine.due_date)}</span>
                        <span className="text-text-secondary">
                          Returned: {fine.return_date ? formatDate(fine.return_date) : '—'}
                        </span>
                        {fine.late_days > 0 && (
                          <span className="text-[10px] font-bold text-amber-600">
                            {fine.late_days} day{fine.late_days !== 1 ? 's' : ''} late
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-2 text-sm font-bold text-text-primary">
                      {formatRupees(fine.fine_amount)}
                    </td>
                    <td className="py-4 px-2">
                      {getFineStatusBadge(fine.fine_status)}
                    </td>
                    <td className="py-4 px-2 text-xs text-text-muted max-w-[180px] truncate" title={fine.fine_remarks || ''}>
                      {fine.fine_remarks || '—'}
                    </td>
                    <td className="py-4 px-2 text-right">
                      {fine.fine_status === 'pending' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedFine(fine);
                            setActionStatus('paid');
                            setRemarks(fine.fine_remarks || '');
                            setIsActionModalOpen(true);
                          }}
                        >
                          Collect / Waive
                        </Button>
                      ) : (
                        <span className="text-xs text-text-muted">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No fines found"
            description="There are no fine records matching your criteria."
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

      {/* Collect / Waive Modal */}
      <Modal
        open={isActionModalOpen}
        onClose={() => {
          setIsActionModalOpen(false);
          setSelectedFine(null);
        }}
        title="Fine Action"
        size="sm"
      >
        <form onSubmit={handleAction} className="space-y-4">
          <div className="p-3 bg-surface border border-border rounded-lg mb-4">
            <p className="text-xs text-text-muted mb-1">Fine Amount</p>
            <p className="text-xl font-bold text-text-primary">
              {formatRupees(selectedFine?.fine_amount)}
            </p>
            <p className="text-sm text-text-secondary mt-2">
              {selectedFine?.borrower_name || '—'} ({selectedFine?.borrower_identifier || selectedFine?.borrower_type})
            </p>
            <p className="text-xs text-text-muted mt-0.5">
              {selectedFine?.book_title}
              {selectedFine?.late_days > 0 ? ` · ${selectedFine.late_days} day(s) late` : ''}
            </p>
          </div>

          <Select
            label="Action"
            options={[
              { label: 'Mark as Paid (Collected)', value: 'paid' },
              { label: 'Mark as Waived', value: 'waived' },
            ]}
            value={actionStatus}
            onChange={(e) => setActionStatus(e.target.value)}
          />

          <Textarea
            label="Remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Receipt number, waiver reason, or internal notes..."
            rows={2}
          />

          <div className="flex justify-end gap-3 pt-4">
            <Button
              variant="ghost"
              onClick={() => {
                setIsActionModalOpen(false);
                setSelectedFine(null);
              }}
              type="button"
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={actionLoading}>
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default FineCollectionPage;
