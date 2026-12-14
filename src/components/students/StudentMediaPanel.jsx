import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Upload,
  ScanLine,
  Trash2,
  FileDown,
  ScrollText,
  Printer,
  Camera,
  Loader2,
} from 'lucide-react'
import * as studentApi from '@/api/studentsApi'
import { getScannerDevices } from '@/api/scannerApi'
import ScannerModal from '@/pages/students/admit/ScannerModal'
import { DOCUMENT_TYPES } from '@/pages/students/admit/StepDocuments'
import Button from '@/components/ui/Button'
import Select from '@/components/ui/Select'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import useToast from '@/hooks/useToast'
import { getFileUrl } from '@/utils/helpers'

const UPLOAD_DOC_OPTIONS = [
  ...DOCUMENT_TYPES.filter((d) => d.id !== 'photo').map((d) => ({ value: d.id, label: d.label })),
  { value: 'other', label: 'Other Document' },
]

function useLocalScannerDevices() {
  const [scannerState, setScannerState] = useState({
    loading: false,
    supported: true,
    devices: [],
    printers: [],
    imagingDevices: [],
    error: '',
  })

  const refreshScanners = useCallback(async () => {
    setScannerState((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const res = await getScannerDevices()
      const data = res?.data || {}
      setScannerState({
        loading: false,
        supported: data.supported !== false,
        devices: data.devices || [],
        printers: data.printers || [],
        imagingDevices: data.imagingDevices || [],
        error: '',
      })
    } catch (err) {
      setScannerState((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Could not query local scanner devices.',
      }))
    }
  }, [])

  useEffect(() => {
    refreshScanners()
  }, [refreshScanners])

  return { scannerState, refreshScanners }
}

/**
 * Allows uploading (with optional crop/rotate in ScannerModal) or scanning a
 * student's Passport Photo after admission.
 */
export const StudentPhotoActions = ({ studentId, hasPhoto, onUpdated }) => {
  const { toastSuccess, toastError } = useToast()
  const { scannerState, refreshScanners } = useLocalScannerDevices()
  const fileInputRef = useRef(null)

  const [uploading, setUploading] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [initialFile, setInitialFile] = useState(null)

  const uploadPhotoFile = async (file) => {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return toastError('Only JPG, PNG or WEBP images are allowed for passport photo.')
    }
    if (file.size > 5 * 1024 * 1024) {
      return toastError('Photo file exceeds 5MB limit.')
    }

    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('photo', file)
      const res = await studentApi.uploadPhoto(studentId, fd)
      toastSuccess(res.message || 'Passport photo saved.')
      onUpdated?.(res.data?.photo_path)
    } catch (err) {
      toastError(err.message || 'Failed to upload passport photo.')
    } finally {
      setUploading(false)
    }
  }

  const handleFilePicked = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return toastError('Only JPG, PNG or WEBP images are allowed.')
    }
    // Open crop/rotate modal so user can frame passport photo cleanly
    setInitialFile(file)
    setScannerOpen(true)
  }

  const handleScannerAttach = (_docId, file) => {
    setScannerOpen(false)
    setInitialFile(null)
    uploadPhotoFile(file)
  }

  return (
    <div className="w-full pt-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFilePicked}
      />
      <div className="flex items-center justify-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Upload}
          loading={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          {hasPhoto ? 'Change Photo' : 'Upload Photo'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={ScanLine}
          disabled={uploading}
          onClick={() => {
            setInitialFile(null)
            setScannerOpen(true)
          }}
        >
          Scan
        </Button>
      </div>

      {scannerOpen && (
        <ScannerModal
          key={`student-photo-${studentId}-${initialFile ? 'crop' : 'scan'}`}
          open={scannerOpen}
          onClose={() => {
            setScannerOpen(false)
            setInitialFile(null)
          }}
          targetDoc={{ id: 'photo', label: 'Passport Photo' }}
          initialImageFile={initialFile}
          scannerState={scannerState}
          onRefreshDevices={refreshScanners}
          onAttachFile={handleScannerAttach}
        />
      )}
    </div>
  )
}

/**
 * Full Document manager for admitted students (Select File, Crop/Rotate Image,
 * Hardware WIA / Camera Scan, Multi-page PDF, and Delete) matching Admission parity.
 */
export const StudentDocumentsCard = ({
  studentId,
  documents = [],
  canManage = false,
  onChanged,
  title = 'Documents',
  subtitle = 'Upload or scan student documents and certificates (Max 5MB)',
  className = '',
}) => {
  const { toastSuccess, toastError } = useToast()
  const { scannerState, refreshScanners } = useLocalScannerDevices()
  const fileInputRef = useRef(null)

  const [docType, setDocType] = useState('birth_certificate')
  const [uploading, setUploading] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [initialFile, setInitialFile] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const selectedDocMeta =
    UPLOAD_DOC_OPTIONS.find((opt) => opt.value === docType) || { value: docType, label: 'Document' }

  const uploadDocFile = async (file) => {
    if (!file) return
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
    if (!allowed.includes(file.type)) {
      return toastError('Only JPG, PNG, WEBP, or PDF files are allowed.')
    }
    if (file.size > 5 * 1024 * 1024) {
      return toastError('File size exceeds 5MB limit.')
    }

    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('document', file)
      fd.append('document_type', docType)
      fd.append('name', `${selectedDocMeta.label}${file.name ? ` - ${file.name}` : ''}`)
      const res = await studentApi.uploadDocument(studentId, fd)
      toastSuccess(res.message || 'Document uploaded successfully.')
      onChanged?.({ type: 'uploaded', doc: res.data })
    } catch (err) {
      toastError(err.message || 'Failed to upload document.')
    } finally {
      setUploading(false)
    }
  }

  const handleFilePicked = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.type?.startsWith('image/')) {
      setInitialFile(file)
      setScannerOpen(true)
      return
    }
    uploadDocFile(file)
  }

  const handleScannerAttach = (_id, file) => {
    setScannerOpen(false)
    setInitialFile(null)
    uploadDocFile(file)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleteLoading) return
    setDeleteLoading(true)
    try {
      await studentApi.deleteDocument(studentId, deleteTarget.id)
      toastSuccess('Document deleted.')
      const removedId = deleteTarget.id
      setDeleteTarget(null)
      onChanged?.({ type: 'deleted', docId: removedId })
    } catch (err) {
      toastError(err.message || 'Failed to delete document.')
    } finally {
      setDeleteLoading(false)
    }
  }

  const connectedScanner = scannerState.devices[0]

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 space-y-5 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">{title}</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
        </div>
        {canManage && (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold w-fit ${
              connectedScanner
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
            }`}
          >
            {connectedScanner ? <Printer size={12} /> : <Camera size={12} />}
            {connectedScanner ? `Scanner Ready: ${connectedScanner.name}` : 'Camera & Upload Ready'}
          </span>
        )}
      </div>

      {canManage && (
        <div className="p-3.5 rounded-xl border border-dashed border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/20 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <Select
              label="Document Type"
              options={UPLOAD_DOC_OPTIONS}
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            onChange={handleFilePicked}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={uploading ? Loader2 : Upload}
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? 'Uploading...' : 'Select File'}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={ScanLine}
              disabled={uploading}
              onClick={() => {
                setInitialFile(null)
                setScannerOpen(true)
              }}
            >
              Scan Document
            </Button>
          </div>
        </div>
      )}

      {documents.length === 0 ? (
        <div className="py-8 text-center border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
          <ScrollText size={32} className="mx-auto text-gray-300 dark:text-gray-600 mb-2" />
          <p className="text-xs text-gray-400 dark:text-gray-400 font-medium">No documents uploaded yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-3 p-3 rounded-lg border border-gray-100 dark:border-gray-700/60 bg-gray-50/50 dark:bg-gray-800/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-white dark:bg-gray-700 rounded shadow-sm text-indigo-600 dark:text-indigo-400 shrink-0">
                  <ScrollText size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate">
                    {doc.name}
                  </p>
                  <p className="text-[10px] uppercase font-semibold text-gray-400">
                    {(doc.document_type || 'document').replace(/_/g, ' ')}
                    {doc.file_size ? ` · ${(doc.file_size / 1024).toFixed(0)} KB` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={getFileUrl(doc.file_path)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
                  title="View / Download"
                >
                  <FileDown size={14} />
                </a>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(doc)}
                    className="p-2 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    title="Delete Document"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {scannerOpen && (
        <ScannerModal
          key={`student-doc-${studentId}-${docType}-${initialFile ? 'crop' : 'scan'}`}
          open={scannerOpen}
          onClose={() => {
            setScannerOpen(false)
            setInitialFile(null)
          }}
          targetDoc={{ id: docType, label: selectedDocMeta.label }}
          initialImageFile={initialFile}
          scannerState={scannerState}
          onRefreshDevices={refreshScanners}
          onAttachFile={handleScannerAttach}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleteLoading && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Document?"
        description={`Are you sure you want to delete "${deleteTarget?.name || 'this document'}"? This will permanently remove the file.`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  )
}
