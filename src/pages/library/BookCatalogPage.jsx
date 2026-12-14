import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Book, User, Hash, MapPin, Globe, ExternalLink, Trash2,
  Pencil, Search, Plus, FileSpreadsheet, Eye, X, Calendar, BookOpen,
  BookOpenCheck, Clock
} from 'lucide-react';
import libraryApi from '../../api/libraryApi';
import useToast from '../../hooks/useToast';
import usePageTitle from '../../hooks/usePageTitle';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import TableSkeleton from '../../components/ui/TableSkeleton';
import BookFormModal from '../../components/library/BookFormModal';
import IssueBookModal from '../../components/library/IssueBookModal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ProgressBar from '../../components/ui/ProgressBar';

const CATEGORIES = [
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

const getAvailabilityPercent = (available, total) => {
  const tot = Number(total) || 0;
  if (tot <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((Number(available) || 0) / tot) * 100)));
};

const formatCategory = (category) => (category || 'other').replace(/_/g, ' ');

const BookCatalogPage = () => {
  usePageTitle('Book Catalog');
  const { toastSuccess, toastError } = useToast();

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalBooks, setTotalBooks] = useState(0);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('issue'); // 'issue' | 'reserve'
  const [bookToIssue, setBookToIssue] = useState(null);
  const [issueLoading, setIssueLoading] = useState(false);

  const [detailBook, setDetailBook] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [bookToDelete, setBookToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await libraryApi.getBooks({
        page,
        search: debouncedSearch || undefined,
        category: category || undefined,
        availability: availability || undefined,
        limit: 10,
      });
      setBooks(data?.books || []);
      setTotalPages(Math.max(Number(data?.totalPages) || 1, 1));
      setTotalBooks(Number(data?.total) || 0);
    } catch (err) {
      toastError(err.message || 'Failed to fetch books');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, category, availability, toastError]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBooks();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchBooks]);

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    setPage(1);
    setDebouncedSearch(search.trim());
  };

  const handleOpenDetails = async (book) => {
    setDetailBook(book);
    setDetailLoading(true);
    try {
      const { data } = await libraryApi.getBook(book.id);
      if (data) setDetailBook(data);
    } catch (err) {
      toastError(err.message || 'Failed to load book details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateOrUpdate = async (formData) => {
    if (formLoading) return;
    setFormLoading(true);
    try {
      if (selectedBook) {
        await libraryApi.updateBook(selectedBook.id, formData);
        toastSuccess('Book updated successfully');
      } else {
        await libraryApi.createBook(formData);
        toastSuccess('Book added to catalog');
      }
      setIsFormModalOpen(false);
      fetchBooks();
    } catch (err) {
      toastError(err.message || 'Action failed');
    } finally {
      setFormLoading(false);
    }
  };

  const handleIssueOrReserve = async (payload) => {
    if (issueLoading) return;
    setIssueLoading(true);
    try {
      if (modalMode === 'reserve') {
        await libraryApi.createReservation(payload);
        toastSuccess('Book reserved successfully');
      } else {
        await libraryApi.issueBook(payload);
        toastSuccess('Book issued successfully');
      }
      setIsIssueModalOpen(false);
      fetchBooks();
    } catch (err) {
      toastError(err.message || (modalMode === 'reserve' ? 'Failed to reserve book' : 'Failed to issue book'));
    } finally {
      setIssueLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!bookToDelete || deleteLoading) return;
    setDeleteLoading(true);
    try {
      await libraryApi.deleteBook(bookToDelete.id);
      toastSuccess('Book deleted successfully');
      setIsDeleteDialogOpen(false);
      setBookToDelete(null);
      fetchBooks();
    } catch (err) {
      toastError(err.message || 'Failed to delete book');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('');
    setAvailability('');
    setPage(1);
  };

  const openIssueForBook = (book) => {
    setBookToIssue(book);
    setModalMode('issue');
    setIsIssueModalOpen(true);
  };

  const openReserveForBook = (book) => {
    setBookToIssue(book);
    setModalMode('reserve');
    setIsIssueModalOpen(true);
  };

  const hasFilters = Boolean(search || category || availability);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Book Catalog</h1>
          <p className="text-text-muted">Manage your school library collection ({totalBooks} book{totalBooks === 1 ? '' : 's'})</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={BookOpenCheck} onClick={() => openIssueForBook(null)}>
            Issue Book
          </Button>
          <Link to="/library/books/import">
            <Button variant="secondary" icon={FileSpreadsheet}>Bulk Import</Button>
          </Link>
          <Button variant="primary" icon={Plus} onClick={() => { setSelectedBook(null); setIsFormModalOpen(true); }}>
            Add New Book
          </Button>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[28px] p-6">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="relative">
            <Input
              placeholder="Search title, author, ISBN, shelf..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              icon={Search}
              className={search ? 'pr-9' : ''}
            />
            {search && (
              <button
                type="button"
                onClick={() => { setSearch(''); setDebouncedSearch(''); setPage(1); }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <Select
            options={CATEGORIES}
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
          />
          <Select
            options={[
              { label: 'All Availability', value: '' },
              { label: 'In Stock', value: 'available' },
              { label: 'Out of Stock', value: 'out_of_stock' },
            ]}
            value={availability}
            onChange={(e) => { setAvailability(e.target.value); setPage(1); }}
          />
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" className="flex-1">Search</Button>
            {hasFilters && (
              <Button type="button" variant="ghost" onClick={handleResetFilters}>
                Reset
              </Button>
            )}
          </div>
        </form>

        {loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : books.length > 0 ? (
          <div className="space-y-4">
            {/* Mobile: Card View */}
            <div className="grid grid-cols-1 gap-4 md:hidden">
              {books.map((book) => {
                const pct = getAvailabilityPercent(book.available_copies, book.total_copies);
                return (
                  <div
                    key={book.id}
                    onClick={() => handleOpenDetails(book)}
                    className="bg-surface-raised border border-border rounded-2xl p-4 flex flex-col gap-4 cursor-pointer"
                  >
                    <div className="flex gap-4">
                      <div className="w-20 h-28 rounded-lg bg-surface border border-border overflow-hidden shrink-0 shadow-sm">
                        {book.cover_image_url ? (
                          <img src={book.cover_image_url} alt={book.title} className="w-full h-full object-cover" onError={(e) => { e.target.src = 'https://placehold.co/100x140?text=No+Cover'; }} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-text-muted">
                            <Book size={24} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <Badge variant="ghost" className="capitalize text-[10px] py-0">{formatCategory(book.category)}</Badge>
                          {book.digital_url && (
                            <a
                              href={book.digital_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-primary-600 hover:text-primary-700"
                            >
                              <Globe size={14} />
                            </a>
                          )}
                        </div>
                        <h3 className="font-bold text-text-primary truncate">{book.title}</h3>
                        <p className="text-xs text-text-muted truncate">{book.author}</p>
                        <p className="text-[10px] text-text-muted mt-1 uppercase tracking-wider font-bold">ISBN: {book.isbn || 'N/A'}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs py-2 border-y border-border/50">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-text-muted uppercase tracking-wider font-bold text-[9px]">Shelf</span>
                        <span className="text-text-primary font-bold">{book.shelf_location || '—'}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-text-muted uppercase tracking-wider font-bold text-[9px] block mb-0.5">Stock</span>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-text-primary">{book.available_copies} / {book.total_copies}</span>
                          <div className="w-12 h-1.5 rounded-full bg-surface border border-border/50 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: book.available_copies === 0 ? '#ef4444' : book.available_copies < 3 ? '#f59e0b' : '#22c55e',
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      {book.available_copies > 0 ? (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={BookOpenCheck}
                          className="flex-1"
                          onClick={() => openIssueForBook(book)}
                        >
                          Issue Book
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={Clock}
                          className="flex-1 text-amber-600 border-amber-300"
                          onClick={() => openReserveForBook(book)}
                        >
                          Reserve
                        </Button>
                      )}
                      {book.digital_url && (
                        <a href={book.digital_url} target="_blank" rel="noopener noreferrer" className="flex-1">
                          <Button variant="secondary" size="sm" className="w-full" icon={ExternalLink}>Read</Button>
                        </a>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        className="px-2.5"
                        onClick={() => { setSelectedBook(book); setIsFormModalOpen(true); }}
                        icon={Pencil}
                        aria-label={`Edit ${book.title}`}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 px-2.5 hover:bg-red-50"
                        onClick={() => { setBookToDelete(book); setIsDeleteDialogOpen(true); }}
                        icon={Trash2}
                        aria-label={`Delete ${book.title}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop: Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-4 px-2 text-sm font-black uppercase tracking-widest text-text-muted">Book Catalog</th>
                    <th className="py-4 px-2 text-sm font-black uppercase tracking-widest text-text-muted text-center">Category</th>
                    <th className="py-4 px-2 text-sm font-black uppercase tracking-widest text-text-muted text-center">Location</th>
                    <th className="py-4 px-2 text-sm font-black uppercase tracking-widest text-text-muted">Availability Status</th>
                    <th className="py-4 px-2 text-sm font-black uppercase tracking-widest text-text-muted text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {books.map((book) => {
                    const pct = getAvailabilityPercent(book.available_copies, book.total_copies);
                    return (
                      <tr
                        key={book.id}
                        onClick={() => handleOpenDetails(book)}
                        className="border-b border-border hover:bg-surface-raised transition-colors group cursor-pointer"
                      >
                        <td className="py-4 px-2 min-w-[300px]">
                          <div className="flex gap-4">
                            <div className="w-12 h-16 rounded-md bg-surface border border-border overflow-hidden shrink-0 group-hover:scale-105 transition-transform">
                              {book.cover_image_url ? (
                                <img src={book.cover_image_url} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.src = 'https://placehold.co/60x80?text=Cover'; }} />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-text-muted opacity-40"><Book size={18} /></div>
                              )}
                            </div>
                            <div className="flex flex-col justify-center min-w-0">
                              <span className="font-bold text-text-primary truncate">{book.title}</span>
                              <span className="text-xs text-text-muted truncate flex items-center gap-1.5">
                                <User size={10} className="shrink-0" /> {book.author}
                                <span className="opacity-30">|</span>
                                <Hash size={10} className="shrink-0" /> {book.isbn || 'No ISBN'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-2 text-center">
                          <Badge variant="ghost" className="capitalize text-[10px]">{formatCategory(book.category)}</Badge>
                        </td>
                        <td className="py-4 px-2 text-sm text-center font-bold text-text-secondary">
                          <div className="flex items-center justify-center gap-1.5">
                            <MapPin size={12} className="text-text-muted" />
                            {book.shelf_location || 'N/A'}
                          </div>
                        </td>
                        <td className="py-4 px-2 min-w-[180px]">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex justify-between text-[10px] font-black uppercase tracking-wider text-text-muted">
                              <span>{book.available_copies} / {book.total_copies} Left</span>
                              <span>{pct}%</span>
                            </div>
                            <ProgressBar
                              value={book.available_copies}
                              max={Math.max(book.total_copies, 1)}
                              color={book.available_copies === 0 ? 'red' : book.available_copies < 3 ? 'orange' : 'green'}
                            />
                          </div>
                        </td>
                        <td className="py-4 px-2 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {book.digital_url && (
                              <a href={book.digital_url} target="_blank" rel="noopener noreferrer">
                                <Button variant="ghost" size="sm" className="text-blue-600 hover:bg-blue-50" icon={Globe} title="Read Digital Copy" />
                              </a>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenDetails(book)}
                              icon={Eye}
                              aria-label={`View ${book.title}`}
                            />
                            {book.available_copies > 0 ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={BookOpenCheck}
                                className="bg-brand/10 text-brand border-brand/25 hover:bg-brand hover:text-white font-bold text-xs px-3"
                                onClick={() => openIssueForBook(book)}
                                title={`Issue "${book.title}" (${book.available_copies} available)`}
                              >
                                Issue
                              </Button>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={Clock}
                                className="bg-amber-500/10 text-amber-700 border-amber-500/25 hover:bg-amber-500 hover:text-white font-bold text-xs px-3"
                                onClick={() => openReserveForBook(book)}
                                title={`All copies out — reserve "${book.title}"`}
                              >
                                Reserve
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => { setSelectedBook(book); setIsFormModalOpen(true); }}
                              icon={Pencil}
                              aria-label={`Edit ${book.title}`}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-500 hover:bg-red-50"
                              onClick={() => { setBookToDelete(book); setIsDeleteDialogOpen(true); }}
                              icon={Trash2}
                              aria-label={`Delete ${book.title}`}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            title="No books found"
            description={hasFilters ? 'No books match your search or filters.' : 'Add books to your library catalog to get started.'}
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={handleResetFilters}>Clear Filters</Button>
              ) : (
                <Button variant="primary" onClick={() => { setSelectedBook(null); setIsFormModalOpen(true); }}>Add New Book</Button>
              )
            }
          />
        )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            <Button variant="ghost" disabled={page <= 1 || loading} onClick={() => setPage(p => Math.max(1, p - 1))}>Previous</Button>
            <span className="flex items-center px-4 text-sm">Page {page} of {totalPages}</span>
            <Button variant="ghost" disabled={page >= totalPages || loading} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        )}
      </div>

      {/* Book Details & Current Issues Modal */}
      <Modal
        open={Boolean(detailBook)}
        onClose={() => setDetailBook(null)}
        title="Book Details"
        size="lg"
        footer={(
          <div className="flex items-center justify-between w-full gap-2">
            <div>
              {detailBook && (detailBook.available_copies > 0 ? (
                <Button
                  variant="primary"
                  size="sm"
                  icon={BookOpenCheck}
                  onClick={() => {
                    const target = detailBook;
                    setDetailBook(null);
                    openIssueForBook(target);
                  }}
                >
                  Issue This Book
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Clock}
                  className="text-amber-600"
                  onClick={() => {
                    const target = detailBook;
                    setDetailBook(null);
                    openReserveForBook(target);
                  }}
                >
                  Reserve (Waitlist)
                </Button>
              ))}
            </div>
            <Button variant="ghost" onClick={() => setDetailBook(null)}>Close</Button>
          </div>
        )}
      >
        {detailBook && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-5 pb-4 border-b border-border">
              <div className="w-24 h-32 rounded-xl bg-surface-raised border border-border overflow-hidden shrink-0 flex items-center justify-center">
                {detailBook.cover_image_url ? (
                  <img
                    src={detailBook.cover_image_url}
                    alt={detailBook.title}
                    className="w-full h-full object-cover"
                    onError={(e) => { e.target.src = 'https://placehold.co/120x160?text=No+Cover'; }}
                  />
                ) : (
                  <BookOpen size={28} className="text-text-muted" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-bold text-text-primary">{detailBook.title}</h3>
                  <Badge variant="ghost" className="capitalize">{formatCategory(detailBook.category)}</Badge>
                </div>
                <p className="text-sm text-text-secondary font-medium">{detailBook.author}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                  <div>
                    <span className="text-text-muted block">ISBN</span>
                    <span className="font-semibold text-text-primary">{detailBook.isbn || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Publisher</span>
                    <span className="font-semibold text-text-primary">{detailBook.publisher || '--'}</span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Year</span>
                    <span className="font-semibold text-text-primary inline-flex items-center gap-1">
                      <Calendar size={12} /> {detailBook.publication_year || '--'}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted block">Shelf / Stock</span>
                    <span className="font-semibold text-text-primary">
                      {detailBook.shelf_location || '--'} • {detailBook.available_copies}/{detailBook.total_copies}
                    </span>
                  </div>
                </div>
                {detailBook.digital_url && (
                  <div className="pt-1">
                    <a
                      href={detailBook.digital_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                      style={{ color: 'var(--color-brand)' }}
                    >
                      <ExternalLink size={13} /> Open Digital Copy
                    </a>
                  </div>
                )}
              </div>
            </div>

            {detailBook.description && (
              <div className="text-sm text-text-secondary leading-relaxed">
                <p className="text-xs font-bold uppercase tracking-wider text-text-muted mb-1">Description</p>
                <p className="whitespace-pre-wrap">{detailBook.description}</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Currently Issued To
              </p>
              {detailLoading ? (
                <p className="text-xs text-text-muted">Loading active issues...</p>
              ) : Array.isArray(detailBook.issues) && detailBook.issues.length > 0 ? (
                <div className="divide-y divide-border rounded-xl border border-border bg-surface-raised">
                  {detailBook.issues.map((issue) => (
                    <div key={issue.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-text-primary">{issue.borrower_name || `Borrower #${issue.borrower_id}`}</p>
                        <p className="text-text-muted capitalize">
                          {issue.borrower_type} {issue.borrower_identifier ? `• ${issue.borrower_identifier}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant={issue.status === 'overdue' ? 'danger' : 'info'} size="sm">
                          {issue.status}
                        </Badge>
                        {issue.due_date && (
                          <p className="text-[11px] text-text-muted mt-0.5">Due: {issue.due_date}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-muted">No copies are currently issued out.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <BookFormModal
        open={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        onSubmit={handleCreateOrUpdate}
        book={selectedBook}
        loading={formLoading}
      />

      <IssueBookModal
        open={isIssueModalOpen}
        onClose={() => setIsIssueModalOpen(false)}
        onSubmit={handleIssueOrReserve}
        preSelectedBook={bookToIssue}
        loading={issueLoading}
        mode={modalMode}
      />

      <ConfirmDialog
        open={isDeleteDialogOpen}
        onClose={() => !deleteLoading && setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Delete Book"
        description={`Are you sure you want to delete "${bookToDelete?.title}"? This will hide it from the catalog but won't affect past issue records.`}
        loading={deleteLoading}
        variant="danger"
      />
    </div>
  );
};

export default BookCatalogPage;
