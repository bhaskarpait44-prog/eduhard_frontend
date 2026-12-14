import { useState, useEffect, useCallback } from 'react'
import {
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Printer,
  ScanLine,
  RefreshCw,
  Eye,
  Crop,
} from 'lucide-react'
import Button from '@/components/ui/Button'
import { SectionHeading } from './StepIdentity'
import ScannerModal from './ScannerModal'
import { getScannerDevices } from '@/api/scannerApi'

export const DOCUMENT_TYPES = [
  { id: 'photo', label: 'Passport Photo', required: false },
  { id: 'birth_certificate', label: 'Birth Certificate', required: false },
  { id: 'transfer_certificate', label: 'Transfer Certificate', required: false },
  { id: 'marksheet', label: 'HSLC Mark Sheet', required: false },
  { id: 'admit_card', label: 'HSLC Admit Card', required: false },
  { id: 'pass_certificate', label: 'HSLC Pass Certificate', required: false },
  { id: 'registration_certificate', label: 'HSLC Registration Certificate', required: false },
  { id: 'character_certificate', label: 'Character Certificate', required: false },
  { id: 'prc', label: 'PRC', required: false },
  { id: 'caste_certificate', label: 'Caste Certificate', required: false },
  { id: 'blood_group_doc', label: 'Blood Group Proof', required: false },
  { id: 'aadhar_student', label: 'Student Aadhar Card', required: false },
  { id: 'aadhar_father', label: 'Father Aadhar Card', required: false },
  { id: 'aadhar_mother', label: "Mother's Aadhar Card", required: false },
]

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]

const StepDocuments = ({ defaultValues, onNext, onBack, isResuming = false }) => {
  const [files, setFiles] = useState(defaultValues.files || {})
  const [errors, setErrors] = useState({})
  const [scannerModalOpen, setScannerModalOpen] = useState(false)
  const [scannerTargetDoc, setScannerTargetDoc] = useState(null)
  const [scannerInitialFile, setScannerInitialFile] = useState(null)
  const [scannerState, setScannerState] = useState({
    loading: false,
    supported: true,
    devices: [],
    printers: [],
    imagingDevices: [],
    error: '',
  })

  const refreshScanners = useCallback(async () => {
    setScannerState(prev => ({ ...prev, loading: true, error: '' }))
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
      setScannerState(prev => ({
        ...prev,
        loading: false,
        error: err?.message || 'Could not query local scanner devices.',
      }))
    }
  }, [])

  useEffect(() => {
    refreshScanners()
  }, [refreshScanners])

  const validateAndAttachFile = (id, file) => {
    if (!file) return false

    const allowedTypes = id === 'photo' ? ['image/jpeg', 'image/png', 'image/webp'] : ALLOWED_MIME_TYPES
    if (!allowedTypes.includes(file.type)) {
      setErrors(prev => ({
        ...prev,
        [id]: id === 'photo' ? 'Only JPG, PNG or WEBP images are allowed' : 'Only JPG, PNG, WEBP or PDF files are allowed',
      }))
      return false
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors(prev => ({ ...prev, [id]: 'File size exceeds 5MB' }))
      return false
    }

    setFiles(prev => ({ ...prev, [id]: file }))
    setErrors(prev => ({ ...prev, [id]: null }))
    return true
  }

  const handleFileChange = (id, e) => {
    const file = e.target.files[0]
    if (!file) return
    const ok = validateAndAttachFile(id, file)
    if (!ok) {
      e.target.value = ''
    }
  }

  const removeFile = (id) => {
    setFiles(prev => {
      const updated = { ...prev }
      delete updated[id]
      return updated
    })
  }

  const openScanner = (doc = null, initialFile = null) => {
    setScannerTargetDoc(doc)
    setScannerInitialFile(initialFile)
    setScannerModalOpen(true)
  }

  const previewAttachedFile = (file) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  const handleNext = () => {
    const missingRequired = isResuming ? [] : DOCUMENT_TYPES.filter(doc => doc.required && !files[doc.id])

    if (missingRequired.length > 0) {
      const newErrors = {}
      missingRequired.forEach(doc => {
        newErrors[doc.id] = 'This document is required'
      })
      setErrors(newErrors)
      return
    }

    onNext({ files })
  }

  const missingAnyRequired = !isResuming && DOCUMENT_TYPES.some(doc => doc.required && !files[doc.id])
  const connectedScanner = scannerState.devices[0]
  const installedPrinter = scannerState.printers[0]

  return (
    <div className="space-y-6">
      {isResuming && (
        <div className="bg-blue-50 text-blue-700 px-4 py-3 rounded-xl border border-blue-100 text-sm text-left">
          <strong>Resuming Admission:</strong> The student record has already been created. Previously uploaded documents are saved. You can proceed without re-attaching them unless you want to replace them.
        </div>
      )}
      <div
        className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-8 space-y-6 shadow-xl shadow-indigo-500/5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            title="Digital Documents"
            subtitle="Upload files or scan directly with your connected printer/scanner (Max 5MB each)"
          />
          <div className="flex flex-wrap items-center gap-2">
            {missingAnyRequired && (
              <div className="bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100 flex items-center gap-2">
                <AlertCircle size={14} />
                <span className="text-[10px] font-bold uppercase tracking-tight">Optional to skip</span>
              </div>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={Printer}
              onClick={() => openScanner(null)}
            >
              Scanner Setup
            </Button>
          </div>
        </div>

        {/* Hardware Printer / Scanner Status Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                connectedScanner
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              }`}
            >
              <Printer size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate" style={{ color: 'var(--color-text-primary)' }}>
                {scannerState.loading
                  ? 'Detecting local printers & WIA scanners...'
                  : connectedScanner
                    ? `Scanner Ready: ${connectedScanner.name}`
                    : installedPrinter
                      ? `Printer Installed: ${installedPrinter.Name} (Scanner Offline)`
                      : 'No WIA hardware scanner connected'}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--color-text-secondary)' }}>
                {connectedScanner
                  ? `${scannerState.devices.length} scanner device${scannerState.devices.length > 1 ? 's' : ''} online • Click Scan on any document below`
                  : 'Power on & connect your scanner via USB/Wi-Fi, or use Camera Scan inside the Scan dialog.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={refreshScanners}
              disabled={scannerState.loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors hover:opacity-80 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text-primary)',
              }}
            >
              <RefreshCw size={13} className={scannerState.loading ? 'animate-spin' : ''} />
              Detect
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {DOCUMENT_TYPES.map((doc) => (
            <div key={doc.id} className="flex flex-col gap-2">
              <label className="text-xs font-bold text-text-muted uppercase tracking-wider flex items-center gap-1">
                {doc.label} {doc.required && <span className="text-red-500">*</span>}
              </label>

              <div className={`relative group border-2 border-dashed rounded-xl p-3 transition-all ${
                errors[doc.id] ? 'border-red-300 bg-red-50/50 dark:bg-red-900/10' :
                files[doc.id] ? 'border-green-300 bg-green-50/50 dark:bg-green-900/10' :
                'border-border hover:border-brand-soft hover:bg-surface-raised'
              }`}>
                {files[doc.id] ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-2 rounded-lg bg-green-100 text-green-600 shrink-0">
                        <CheckCircle2 size={16} />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-text-primary truncate">
                          {files[doc.id].name}
                        </span>
                        <span className="text-[10px] text-text-muted">
                          {(files[doc.id].size / 1024 / 1024).toFixed(2)} MB
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => previewAttachedFile(files[doc.id])}
                        className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-text-muted hover:text-indigo-600 transition-colors"
                        title="Preview document"
                      >
                        <Eye size={15} />
                      </button>
                      {files[doc.id].type?.startsWith('image/') && (
                        <button
                          type="button"
                          onClick={() => openScanner(doc, files[doc.id])}
                          className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-text-muted hover:text-indigo-600 transition-colors"
                          title="Crop, rotate & adjust image"
                        >
                          <Crop size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openScanner(doc)}
                        className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-text-muted hover:text-indigo-600 transition-colors"
                        title="Rescan document"
                      >
                        <ScanLine size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFile(doc.id)}
                        className="p-1.5 rounded-lg hover:bg-red-100 text-text-muted hover:text-red-600 transition-colors"
                        title="Remove file"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col items-center justify-center py-2 px-2 rounded-lg cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                      <Upload size={18} className="text-text-muted mb-1" />
                      <span className="text-xs text-text-muted font-medium">Select File</span>
                      <input
                        type="file"
                        className="hidden"
                        accept={doc.id === 'photo' ? 'image/jpeg,image/png,image/webp' : 'image/*,application/pdf'}
                        onChange={(e) => handleFileChange(doc.id, e)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => openScanner(doc)}
                      className="flex flex-col items-center justify-center py-2 px-2 rounded-lg border border-dashed border-indigo-300/70 dark:border-indigo-700/70 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-900/20 transition-colors"
                    >
                      <ScanLine size={18} className="mb-1" />
                      <span className="text-xs font-semibold">Scan</span>
                    </button>
                  </div>
                )}
              </div>
              {errors[doc.id] && (
                <span className="text-[10px] font-bold text-red-500 flex items-center gap-1">
                  <AlertCircle size={10} /> {errors[doc.id]}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-between items-center bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm mt-6">
        <Button variant="secondary" type="button" onClick={onBack}>← Back</Button>
        <div className="flex gap-3">
          <Button onClick={handleNext} className="shadow-lg shadow-indigo-500/20">
            {isResuming ? 'Continue to Access →' : missingAnyRequired ? 'Upload & Continue →' : 'Continue to Access →'}
          </Button>
        </div>
      </div>

      {scannerModalOpen && (
        <ScannerModal
          key={`${scannerTargetDoc?.id || 'setup'}_${scannerInitialFile ? 'edit' : 'scan'}`}
          open={scannerModalOpen}
          onClose={() => {
            setScannerModalOpen(false)
            setScannerInitialFile(null)
          }}
          targetDoc={scannerTargetDoc}
          initialImageFile={scannerInitialFile}
          scannerState={scannerState}
          onRefreshDevices={refreshScanners}
          onAttachFile={validateAndAttachFile}
        />
      )}
    </div>
  )
}

export default StepDocuments
