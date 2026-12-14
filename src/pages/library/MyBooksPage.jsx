import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BookOpen,
  Clock,
  ExternalLink,
  Library,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import libraryApi from '../../api/libraryApi';
import usePageTitle from '../../hooks/usePageTitle';
import useToast from '../../hooks/useToast';
import { formatDate } from '../../utils/helpers';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TableSkeleton from '../../components/ui/TableSkeleton';

const CATEGORY_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Fiction', value: 'fiction' },
  { label: 'Non-Fiction', value: 'non_fiction' },
  { label: 'Science', value: 'science' },
  { label: 'Mathematics', value: 'mathematics' },
  { label: 'History', value: 'history' },
  { label: 'Geography', value: 'geography' },
  { label: 'Literature', value: 'literature' },
  { label: 'Reference', value: 'reference' },
  { label: 'Magazine', value: 'magazine' },
  { label: 'Other', value: 'other' },
];

const AVAILABILITY_OPTIONS = [
  { label: 'All Books', value: '' },
  { label: 'Available on Shelf', value: 'available' },
  { label: 'Out of Stock (Waitlist)', value: 'out_of_stock' },
];

const formatRupees = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${Number.isInteger(num) ? num : num.toFixed(2).replace(/\.00$/, '')}`;
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'issued':   return <Badge variant="primary">Issued</Badge>;
    case 'returned': return <Badge variant="success">Returned</Badge>;
    case 'overdue':  return <Badge variant="danger">Overdue</Badge>;
    default:         return <Badge variant="ghost">{status}</Badge>;
  }
};

const getReservationBadge = (status) => {
  switch (status) {
    case 'pending':   return <Badge variant="primary">Waitlist</Badge>;
    case 'ready':     return <Badge variant="success">Ready for Pickup</Badge>;
    case 'completed': return <Badge variant="ghost">Fulfilled</Badge>;
    case 'cancelled': return <Badge variant="ghost">Cancelled</Badge>;
    case 'expired':   return <Badge variant="danger">Expired</Badge>;
    default:          return <Badge variant="ghost">{status}</Badge>;
  }
};

const MyBooksPage = () => {
  usePageTitle('My Library');
  const { toastSuccess, toastError } = useToast();

  const [activeTab, setActiveTab] = useState('issues'); // 'issues' | 'reservations' | 'catalog'
  const [issues, setIssues] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loadingPersonal, setLoadingPersonal] = useState(true);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  // Self-service Browse & Reserve Catalog state
  const [catalogBooks, setCatalogBooks] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('');
  const [catalogAvailability, setCatalogAvailability] = useState('');
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogTotalPages, setCatalogTotalPages] = useState(1);
  const [reservingBookId, setReservingBookId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(catalogSearch.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [catalogSearch]);

  const fetchPersonalData = useCallback(async () => {
    setLoadingPersonal(true);
    try {
      const [issuesRes, reservationsRes] = await Promise.all([
        libraryApi.getMyIssues(),
        libraryApi.getMyReservations(),
      ]);
      setIssues(Array.isArray(issuesRes.data) ? issuesRes.data : []);
      setReservations(Array.isArray(reservationsRes.data) ? reservationsRes.data : []);
    } catch (err) {
      toastError(err.message || 'Failed to load your library records.');
    } finally {
      setLoadingPersonal(false);
    }
  }, [toastError]);

  const fetchCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const { data } = await libraryApi.getBooks({
        search: debouncedSearch,
        category: catalogCategory,
        availability: catalogAvailability,
        page: catalogPage,
        limit: 12,
      });
      setCatalogBooks(data?.books || []);
      setCatalogTotalPages(data?.totalPages || 1);
    } catch (err) {
      toastError(err.message || 'Failed to load library catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, [debouncedSearch, catalogCategory, catalogAvailability, catalogPage, toastError]);

  useEffect(() => {
    fetchPersonalData();
  }, [fetchPersonalData]);

  useEffect(() => {
    if (activeTab === 'catalog') {
      fetchCatalog();
    }
  }, [activeTab, fetchCatalog]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      const res = await libraryApi.cancelReservation(cancelTarget.id);
      toastSuccess(res.message || 'Reservation cancelled successfully.');
      setCancelTarget(null);
      fetchPersonalData();
    } catch (err) {
      toastError(err.message || 'Failed to cancel reservation. Please try again.');
    } finally {
      setCancelLoading(false);
    }
  };

  const handleReserveBook = async (bookId) => {
    setReservingBookId(bookId);
    try {
      const res = await libraryApi.createReservation({ book_id: bookId });
      toastSuccess(res.message || 'Book reserved successfully.');
      await fetchPersonalData();
    } catch (err) {
      toastError(err.message || 'Failed to reserve book.');
    } finally {
      setReservingBookId(null);
    }
  };

  const activeIssues = useMemo(
    () => issues.filter((i) => i.status !== 'returned'),
    [issues]
  );
  const overdueCount = useMemo(
    () => activeIssues.filter((i) => i.status === 'overdue').length,
    [activeIssues]
  );
  const pendingFineTotal = useMemo(
    () => issues
      .filter((i) => i.fine_status === 'pending' && Number(i.fine_amount) > 0)
      .reduce((sum, i) => sum + Number(i.fine_amount || 0), 0),
    [issues]
  );
  const activeReservations = useMemo(
    () => reservations.filter((r) => r.status === 'pending' || r.status === 'ready'),
    [reservations]
  );
  const readyPickupCount = useMemo(
    () => activeReservations.filter((r) => r.status === 'ready').length,
    [activeReservations]
  );

  const issuedBookIdSet = useMemo(
    () => new Set(activeIssues.map((i) => i.book_id)),
    [activeIssues]
  );
  const reservationByBookId = useMemo(() => {
    const map = new Map();
    activeReservations.forEach((r) => map.set(r.book_id, r));
    return map;
  }, [activeReservations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">My Library</h1>
          <p className="text-text-muted">
            Track your borrowed books, waitlist positions, and reserve books from the catalog
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          onClick={() => {
            fetchPersonalData();
            if (activeTab === 'catalog') fetchCatalog();
          }}
        >
          Refresh
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('issues')}
          className="text-left p-4 rounded-2xl bg-surface border border-border hover:bg-surface-raised transition-colors flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <BookOpen size={18} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Currently Borrowed</p>
            <p className="text-xl font-black text-text-primary">
              {activeIssues.length}
              {overdueCount > 0 && (
                <span className="ml-2 text-xs font-bold text-red-500">({overdueCount} overdue)</span>
              )}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reservations')}
          className="text-left p-4 rounded-2xl bg-surface border border-border hover:bg-surface-raised transition-colors flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Clock size={18} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Active Reservations</p>
            <p className="text-xl font-black text-text-primary">
              {activeReservations.length}
              {readyPickupCount > 0 && (
                <span className="ml-2 text-xs font-bold text-emerald-600">({readyPickupCount} ready)</span>
              )}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('issues')}
          className="text-left p-4 rounded-2xl bg-surface border border-border hover:bg-surface-raised transition-colors flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet size={18} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-text-muted">Pending Fines</p>
            <p className={`text-xl font-black ${pendingFineTotal > 0 ? 'text-red-500' : 'text-text-primary'}`}>
              {formatRupees(pendingFineTotal)}
            </p>
          </div>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-surface-raised border border-border rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('issues')}
          className={`px-5 py-2 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'issues' ? 'bg-surface text-brand shadow-sm' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          My Issues ({issues.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reservations')}
          className={`px-5 py-2 rounded-xl text-sm font-medium transition-all ${
            activeTab === 'reservations' ? 'bg-surface text-brand shadow-sm' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          My Reservations ({reservations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className={`px-5 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-1.5 ${
            activeTab === 'catalog' ? 'bg-surface text-brand shadow-sm' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          <Library size={15} />
          Browse & Reserve
        </button>
      </div>

      {/* Tab Body */}
      <div className="bg-surface border border-border rounded-[28px] p-6">
        {activeTab !== 'catalog' && loadingPersonal ? (
          <TableSkeleton rows={3} cols={4} />
        ) : activeTab === 'issues' ? (
          issues.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Book Title</th>
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Dates</th>
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Fine</th>
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {issues.map((issue) => (
                    <tr key={issue.id} className="border-b border-border hover:bg-surface-raised transition-colors">
                      <td className="py-4 px-2">
                        <div className="flex flex-col">
                          <span className="font-medium text-text-primary">{issue.book_title}</span>
                          <span className="text-xs text-text-muted">{issue.book_author}</span>
                        </div>
                      </td>
                      <td className="py-4 px-2">
                        <div className="flex flex-col text-xs space-y-0.5">
                          <span>Issued: {formatDate(issue.issue_date)}</span>
                          <span className={`font-medium ${issue.status === 'overdue' ? 'text-red-500' : 'text-text-muted'}`}>
                            Due: {formatDate(issue.due_date)}
                          </span>
                          {issue.return_date && (
                            <span className="text-emerald-600">Returned: {formatDate(issue.return_date)}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-2 text-sm">
                        {Number(issue.fine_amount) > 0 ? (
                          <div className="flex flex-col">
                            <span className="font-bold text-red-500">{formatRupees(issue.fine_amount)}</span>
                            <span className="text-[10px] uppercase text-text-muted font-bold">{issue.fine_status}</span>
                          </div>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>
                      <td className="py-4 px-2">
                        {getStatusBadge(issue.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No books issued"
              description="You don't have any books issued yet. Browse the catalog to reserve a book."
            />
          )
        ) : activeTab === 'reservations' ? (
          reservations.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Book Title</th>
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Reserved On</th>
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary">Status</th>
                    <th className="py-4 px-2 text-sm font-semibold text-text-secondary text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((res) => (
                    <tr key={res.id} className="border-b border-border hover:bg-surface-raised transition-colors">
                      <td className="py-4 px-2">
                        <div className="flex flex-col">
                          <span className="font-medium text-text-primary">{res.book?.title}</span>
                          <span className="text-xs text-text-muted">{res.book?.author}</span>
                        </div>
                      </td>
                      <td className="py-4 px-2 text-sm">
                        <div className="flex flex-col">
                          <span>{formatDate(res.reservation_date)}</span>
                          {res.expires_at && (
                            <span className="text-[11px] text-amber-600 font-medium">
                              Pickup expires: {formatDate(res.expires_at)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-2">
                        <div className="flex flex-col items-start gap-1">
                          {getReservationBadge(res.status)}
                          {res.status === 'pending' && res.queue_position && (
                            <span className="text-[11px] text-text-muted font-medium">
                              Queue position #{res.queue_position}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-2 text-right">
                        {(res.status === 'pending' || res.status === 'ready') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-500 hover:bg-red-50"
                            onClick={() => setCancelTarget(res)}
                          >
                            Cancel
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No reservations"
              description="You haven't reserved any books yet. Visit Browse & Reserve to request a book."
            />
          )
        ) : (
          /* Browse & Reserve Tab */
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <Input
                  label="Search Catalog"
                  placeholder="Title, author, ISBN, or publisher..."
                  value={catalogSearch}
                  onChange={(e) => {
                    setCatalogSearch(e.target.value);
                    setCatalogPage(1);
                  }}
                  icon={Search}
                />
              </div>
              <Select
                label="Category"
                options={CATEGORY_OPTIONS}
                value={catalogCategory}
                onChange={(e) => {
                  setCatalogCategory(e.target.value);
                  setCatalogPage(1);
                }}
              />
              <Select
                label="Availability"
                options={AVAILABILITY_OPTIONS}
                value={catalogAvailability}
                onChange={(e) => {
                  setCatalogAvailability(e.target.value);
                  setCatalogPage(1);
                }}
              />
            </div>

            {catalogLoading ? (
              <TableSkeleton rows={4} cols={4} />
            ) : catalogBooks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {catalogBooks.map((book) => {
                  const isIssuedToMe = issuedBookIdSet.has(book.id);
                  const myRes = reservationByBookId.get(book.id);
                  const avail = book.available_copies ?? 0;

                  return (
                    <div
                      key={book.id}
                      className="p-4 rounded-2xl border border-border bg-surface-raised/40 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-text-primary leading-snug">{book.title}</h3>
                          <Badge variant={avail > 0 ? 'success' : 'warning'} size="sm">
                            {avail > 0 ? `${avail} avail` : 'Waitlist'}
                          </Badge>
                        </div>
                        <p className="text-xs text-text-muted">{book.author}</p>
                        <div className="flex flex-wrap gap-2 text-[11px] text-text-muted">
                          <span className="capitalize">{(book.category || 'other').replace('_', ' ')}</span>
                          {book.shelf_location && <span>· Shelf: {book.shelf_location}</span>}
                          {book.isbn && <span>· ISBN: {book.isbn}</span>}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                        {book.digital_url ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            icon={ExternalLink}
                            onClick={() => window.open(book.digital_url, '_blank', 'noopener,noreferrer')}
                          >
                            Digital Copy
                          </Button>
                        ) : (
                          <span className="text-[11px] text-text-muted">
                            {book.total_copies} total cop{book.total_copies === 1 ? 'y' : 'ies'}
                          </span>
                        )}

                        {isIssuedToMe ? (
                          <Badge variant="primary" size="sm">Issued to You</Badge>
                        ) : myRes ? (
                          <Badge variant={myRes.status === 'ready' ? 'success' : 'primary'} size="sm">
                            {myRes.status === 'ready'
                              ? 'Ready for Pickup'
                              : `Reserved (#${myRes.queue_position || 1})`}
                          </Badge>
                        ) : (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            loading={reservingBookId === book.id}
                            onClick={() => handleReserveBook(book.id)}
                          >
                            Reserve
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No matching books"
                description="Try clearing your search or filters to browse the full library catalog."
              />
            )}

            {catalogTotalPages > 1 && (
              <div className="flex justify-center gap-2 pt-2">
                <Button variant="ghost" disabled={catalogPage <= 1} onClick={() => setCatalogPage((p) => p - 1)}>
                  Previous
                </Button>
                <span className="flex items-center px-4 text-sm">
                  Page {catalogPage} of {catalogTotalPages}
                </span>
                <Button
                  variant="ghost"
                  disabled={catalogPage >= catalogTotalPages}
                  onClick={() => setCatalogPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cancel Reservation Confirmation */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelLoading}
        title="Cancel Reservation?"
        description={
          cancelTarget?.status === 'ready'
            ? `A copy of "${cancelTarget.book?.title}" is currently held for you. Cancelling will release this copy to the next person in line or back to shelf stock.`
            : `Cancel your waitlist reservation for "${cancelTarget?.book?.title || 'this book'}"?`
        }
        confirmLabel="Yes, Cancel"
        variant="danger"
      />
    </div>
  );
};

export default MyBooksPage;
