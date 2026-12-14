import React, { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import libraryApi from '../../api/libraryApi';
import useToast from '../../hooks/useToast';

const IssueBookModal = ({
  open,
  onClose,
  onSubmit,
  preSelectedBook = null,
  preSelectedBorrower = null,
  loading,
  mode = 'issue',
}) => {
  const isReserveMode = mode === 'reserve';
  const { toastError, toastWarning } = useToast();
  const [borrowerType, setBorrowerType] = useState('student');
  const [borrowerSearch, setBorrowerSearch] = useState('');
  const [borrowers, setBorrowers] = useState([]);
  const [selectedBorrowerId, setSelectedBorrowerId] = useState('');
  const [selectedBorrowerRole, setSelectedBorrowerRole] = useState('');

  const [bookSearch, setBookSearch] = useState('');
  const [books, setBooks] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState('');

  const effectiveBookId = preSelectedBook ? preSelectedBook.id : selectedBookId;
  const effectiveBorrowerId = preSelectedBorrower ? preSelectedBorrower.id : selectedBorrowerId;
  const effectiveBorrowerRole = preSelectedBorrower
    ? preSelectedBorrower.borrower_type
    : selectedBorrowerRole;

  const [dueDate, setDueDate] = useState('');
  const [searchingBorrowers, setSearchingBorrowers] = useState(false);
  const [searchingBooks, setSearchingBooks] = useState(false);
  const [prevOpen, setPrevOpen] = useState(false);

  if (open && !prevOpen) {
    setPrevOpen(true);
    setSelectedBookId('');
    setBookSearch('');
    setSelectedBorrowerId('');
    setSelectedBorrowerRole('');
    setBorrowerSearch('');
    setBorrowers([]);
    setBooks([]);
  } else if (!open && prevOpen) {
    setPrevOpen(false);
  }

  useEffect(() => {
    let active = true;
    if (open && !isReserveMode) {
      libraryApi.getSettings().then(({ data }) => {
        if (active) {
          const defaultDays = data.max_issue_days || 14;
          const d = new Date();
          d.setDate(d.getDate() + defaultDays);
          setDueDate(d.toISOString().split('T')[0]);
        }
      }).catch((err) => {
        console.error('Failed to fetch library settings', err);
        if (active) {
          const d = new Date();
          d.setDate(d.getDate() + 14);
          setDueDate(d.toISOString().split('T')[0]);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [open, isReserveMode]);

  useEffect(() => {
    const trimmed = borrowerSearch.trim();
    if (!open || trimmed.length < 2 || preSelectedBorrower || selectedBorrowerId) {
      return undefined;
    }

    let active = true;
    const delayDebounceFn = setTimeout(async () => {
      setSearchingBorrowers(true);
      try {
        const { data } = await libraryApi.searchBorrowers({
          type: borrowerType,
          search: trimmed,
          limit: 15,
        });
        if (active) setBorrowers(data?.borrowers || []);
      } catch (err) {
        if (active) toastError(err.message || 'Failed to search borrowers');
      } finally {
        if (active) setSearchingBorrowers(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(delayDebounceFn);
    };
  }, [open, borrowerSearch, borrowerType, selectedBorrowerId, toastError]);

  useEffect(() => {
    const trimmed = bookSearch.trim();
    if (!open || trimmed.length < 2 || preSelectedBook || selectedBookId) {
      return undefined;
    }

    let active = true;
    const delayDebounceFn = setTimeout(async () => {
      setSearchingBooks(true);
      try {
        const { data } = await libraryApi.getBooks({
          search: trimmed,
          availability: isReserveMode ? undefined : 'available',
          limit: 10,
        });
        if (active) setBooks(data?.books || []);
      } catch (err) {
        if (active) toastError(err.message || 'Failed to search books');
      } finally {
        if (active) setSearchingBooks(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(delayDebounceFn);
    };
  }, [open, bookSearch, selectedBookId, preSelectedBook, isReserveMode, toastError]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (loading) return;
    if (!effectiveBookId) return toastWarning('Please select a book');
    if (!effectiveBorrowerId) return toastWarning('Please select a borrower');
    if (!isReserveMode && !dueDate) return toastWarning('Please select a due date');

    const finalBorrowerType = effectiveBorrowerRole === 'student'
      ? 'student'
      : (effectiveBorrowerRole === 'teacher' ? 'teacher' : 'staff');

    if (isReserveMode) {
      onSubmit({
        book_id: parseInt(effectiveBookId, 10),
        borrower_type: finalBorrowerType,
        borrower_id: parseInt(effectiveBorrowerId, 10),
      });
      return;
    }

    onSubmit({
      book_id: parseInt(effectiveBookId, 10),
      borrower_type: finalBorrowerType,
      borrower_id: parseInt(effectiveBorrowerId, 10),
      due_date: dueDate,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isReserveMode ? (preSelectedBook ? 'Reserve Out-of-Stock Book' : 'New Book Reservation') : 'Issue Book'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Book Selection */}
        {!preSelectedBook ? (
          <div className="space-y-1">
            <Input
              label="Search Book"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Search by title, author, or ISBN (2+ chars)..."
            />
            {searchingBooks && <p className="text-xs text-muted">Searching...</p>}
            {books.length > 0 && !selectedBookId && (
              <div className="border border-border rounded-lg max-h-40 overflow-y-auto bg-surface-raised">
                {books.map(b => (
                  <div
                    key={b.id}
                    className="p-2 hover:bg-surface border-b border-border last:border-0 cursor-pointer text-sm"
                    onClick={() => {
                      setSelectedBookId(b.id);
                      setBookSearch(b.title);
                      setBooks([]);
                    }}
                  >
                    <p className="font-medium">{b.title}</p>
                    <p className="text-xs text-muted">{b.author} | {b.available_copies} available</p>
                  </div>
                ))}
              </div>
            )}
            {selectedBookId && !preSelectedBook && (
              <div className="flex justify-between items-center bg-surface p-2 rounded-lg border border-border">
                <span className="text-sm font-medium">{bookSearch}</span>
                <button
                  type="button"
                  className="text-xs text-red-500"
                  onClick={() => { setSelectedBookId(''); setBookSearch(''); }}
                >
                  Change
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-surface p-3 rounded-lg border border-border flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-text-muted mb-1">{isReserveMode ? 'Book to reserve' : 'Book to issue'}</p>
              <p className="font-semibold text-text-primary">{preSelectedBook.title}</p>
              <p className="text-xs text-text-muted">
                {preSelectedBook.author}
                {preSelectedBook.shelf_location ? ` · Shelf ${preSelectedBook.shelf_location}` : ''}
              </p>
            </div>
            {preSelectedBook.available_copies !== undefined && (
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                  preSelectedBook.available_copies > 0
                    ? 'bg-emerald-500/10 text-emerald-600'
                    : 'bg-amber-500/10 text-amber-700'
                }`}
              >
                {preSelectedBook.available_copies} avail
              </span>
            )}
          </div>
        )}

        <hr className="border-border" />

        {/* Borrower Selection */}
        {preSelectedBorrower ? (
          <div className="bg-surface p-3 rounded-lg border border-border">
            <p className="text-xs text-muted mb-1">Borrower</p>
            <p className="font-medium">{preSelectedBorrower.name}</p>
            <p className="text-xs text-text-muted capitalize">
              {preSelectedBorrower.borrower_type} • {preSelectedBorrower.identifier}
            </p>
          </div>
        ) : (
        <div className="space-y-4">
          <Select
            label="Borrower Type"
            options={[
              { label: 'Student', value: 'student' },
              { label: 'Teacher / Staff', value: 'staff' },
            ]}
            value={borrowerType}
            onChange={(e) => {
              setBorrowerType(e.target.value);
              setSelectedBorrowerId('');
              setSelectedBorrowerRole('');
              setBorrowerSearch('');
              setBorrowers([]);
            }}
          />

          <div className="space-y-1">
            <Input
              label={`Search ${borrowerType === 'student' ? 'Student' : 'Teacher / Staff'}`}
              value={borrowerSearch}
              onChange={(e) => setBorrowerSearch(e.target.value)}
              placeholder={`Search by name or ${borrowerType === 'student' ? 'Admission No' : 'Email'} (2+ chars)...`}
            />
            {searchingBorrowers && <p className="text-xs text-muted">Searching...</p>}
            {borrowers.length > 0 && !selectedBorrowerId && (
              <div className="border border-border rounded-lg max-h-40 overflow-y-auto bg-surface-raised">
                {borrowers.map(b => (
                  <div
                    key={`${b.borrower_type || b.role}-${b.id}`}
                    className="p-2 hover:bg-surface border-b border-border last:border-0 cursor-pointer text-sm"
                    onClick={() => {
                      setSelectedBorrowerId(b.id);
                      setBorrowerSearch(b.name);
                      setSelectedBorrowerRole(b.borrower_type || b.role);
                      setBorrowers([]);
                    }}
                  >
                    <p className="font-medium">{b.name}</p>
                    <p className="text-xs text-muted capitalize">{b.role} • {b.identifier}</p>
                  </div>
                ))}
              </div>
            )}
            {selectedBorrowerId && (
              <div className="flex justify-between items-center bg-surface p-2 rounded-lg border border-border">
                <span className="text-sm font-medium">{borrowerSearch}</span>
                <button
                  type="button"
                  className="text-xs text-red-500"
                  onClick={() => { setSelectedBorrowerId(''); setSelectedBorrowerRole(''); setBorrowerSearch(''); }}
                >
                  Change
                </button>
              </div>
            )}
          </div>
        </div>
        )}

        {!isReserveMode && (
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
          />
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="ghost" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={loading}
            disabled={!effectiveBookId || !effectiveBorrowerId}
          >
            {isReserveMode ? 'Reserve Book' : 'Issue Book'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default IssueBookModal;
