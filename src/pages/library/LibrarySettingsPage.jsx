import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, Clock, RefreshCw, RotateCcw, Save, Wallet } from 'lucide-react';
import libraryApi from '../../api/libraryApi';
import useToast from '../../hooks/useToast';
import usePageTitle from '../../hooks/usePageTitle';
import { formatDate } from '../../utils/helpers';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

const DEFAULT_FORM = {
  fine_per_day: '2',
  max_books_per_borrower: '3',
  max_issue_days: '14',
};

const LibrarySettingsPage = () => {
  usePageTitle('Library Settings');
  const { toastSuccess, toastError } = useToast();

  const [form, setForm] = useState(DEFAULT_FORM);
  const [meta, setMeta] = useState({ is_default: true, updated_at: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await libraryApi.getSettings();
      setForm({
        fine_per_day: String(data.fine_per_day ?? 2),
        max_books_per_borrower: String(data.max_books_per_borrower ?? 3),
        max_issue_days: String(data.max_issue_days ?? 14),
      });
      setMeta({
        is_default: Boolean(data.is_default),
        updated_at: data.updated_at || null,
      });
    } catch (err) {
      toastError(err.message || 'Failed to fetch settings.');
    } finally {
      setLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleResetDefaults = () => {
    setForm(DEFAULT_FORM);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const finePerDay = Number(form.fine_per_day);
    const maxBooks = Number(form.max_books_per_borrower);
    const maxDays = Number(form.max_issue_days);

    if (
      form.fine_per_day === ''
      || Number.isNaN(finePerDay)
      || finePerDay < 0
      || finePerDay > 10000
    ) {
      return toastError('Fine per day must be between ₹0 and ₹10,000.');
    }
    if (!Number.isInteger(maxBooks) || maxBooks < 1 || maxBooks > 100) {
      return toastError('Max books per borrower must be a whole number between 1 and 100.');
    }
    if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > 365) {
      return toastError('Max issue duration must be a whole number between 1 and 365.');
    }

    setSaving(true);
    try {
      const res = await libraryApi.updateSettings({
        fine_per_day: Math.round(finePerDay * 100) / 100,
        max_books_per_borrower: maxBooks,
        max_issue_days: maxDays,
      });
      const updated = res.data;
      if (updated) {
        setForm({
          fine_per_day: String(updated.fine_per_day ?? finePerDay),
          max_books_per_borrower: String(updated.max_books_per_borrower ?? maxBooks),
          max_issue_days: String(updated.max_issue_days ?? maxDays),
        });
        setMeta({
          is_default: false,
          updated_at: updated.updated_at || new Date().toISOString(),
        });
      }
      toastSuccess(res.message || 'Library settings updated.');
    } catch (err) {
      toastError(err.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const previewFine = form.fine_per_day !== '' && !Number.isNaN(Number(form.fine_per_day))
    ? Number(form.fine_per_day)
    : 0;
  const previewBooks = Number.isInteger(Number(form.max_books_per_borrower)) && Number(form.max_books_per_borrower) > 0
    ? Number(form.max_books_per_borrower)
    : '—';
  const previewDays = Number.isInteger(Number(form.max_issue_days)) && Number(form.max_issue_days) > 0
    ? Number(form.max_issue_days)
    : '—';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Library Settings</h1>
          <p className="text-text-muted">
            Configure library lending rules and overdue penalties
            {meta.updated_at
              ? ` · Last updated ${formatDate(meta.updated_at)}`
              : meta.is_default
                ? ' · Using system defaults'
                : ''}
          </p>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={fetchSettings} disabled={loading}>
          Refresh
        </Button>
      </div>

      {/* Live Policy Preview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet size={18} />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-text-muted font-bold">Late Fine</p>
            <p className="text-base font-bold text-text-primary">
              {previewFine === 0 ? '₹0 (No Fine)' : `₹${previewFine} / day`}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <BookOpen size={18} />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-text-muted font-bold">Borrow Limit</p>
            <p className="text-base font-bold text-text-primary">
              {previewBooks} {previewBooks === 1 ? 'book' : 'books'}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Clock size={18} />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-text-muted font-bold">Loan Period</p>
            <p className="text-base font-bold text-text-primary">
              {previewDays} {previewDays === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[28px] p-8">
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-16 bg-surface-raised rounded-xl" />
            <div className="h-16 bg-surface-raised rounded-xl" />
            <div className="h-16 bg-surface-raised rounded-xl" />
            <div className="h-10 bg-surface-raised rounded-xl" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <Input
              label="Fine Per Day (₹)"
              name="fine_per_day"
              type="number"
              step="0.01"
              min="0"
              max="10000"
              value={form.fine_per_day}
              onChange={handleChange}
              required
              hint="Amount charged for each day a book is overdue (set 0 for no late fees)."
            />

            <Input
              label="Max Books Per Borrower"
              name="max_books_per_borrower"
              type="number"
              step="1"
              min="1"
              max="100"
              value={form.max_books_per_borrower}
              onChange={handleChange}
              required
              hint="Maximum number of books a student, teacher, or staff member can hold at once."
            />

            <Input
              label="Max Issue Duration (Days)"
              name="max_issue_days"
              type="number"
              step="1"
              min="1"
              max="365"
              value={form.max_issue_days}
              onChange={handleChange}
              required
              hint="Default number of days before a borrowed book becomes due."
            />

            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button
                variant="secondary"
                type="button"
                icon={RotateCcw}
                onClick={handleResetDefaults}
                disabled={saving}
              >
                Reset to Defaults
              </Button>
              <Button
                variant="primary"
                type="submit"
                icon={Save}
                loading={saving}
                className="flex-1"
              >
                Save Settings
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default LibrarySettingsPage;
