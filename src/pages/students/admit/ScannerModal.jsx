import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import Cropper from 'react-easy-crop'
import {
  Printer,
  RefreshCw,
  ScanLine,
  Camera,
  RotateCcw,
  RotateCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  SlidersHorizontal,
  Plus,
  Crop,
  Check,
  Undo2,
} from 'lucide-react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import { scanWithHardware, combinePagesToPdf } from '@/api/scannerApi'

const PREFS_KEY = 'educore_scanner_prefs:v1'

const DEFAULT_PREFS = {
  deviceId: '',
  dpi: 300,
  colorMode: 'color',
  source: 'flatbed',
  paperSize: 'a4',
  outputFormat: 'jpeg',
  useNativeDialog: false,
}

const ASPECT_PRESETS = [
  { id: 'passport', label: 'Passport (3:4)', value: 3 / 4 },
  { id: 'square', label: 'Square (1:1)', value: 1 },
  { id: 'a4', label: 'A4 Portrait', value: 210 / 297 },
  { id: 'a4_land', label: 'A4 Landscape', value: 297 / 210 },
  { id: 'id_card', label: 'ID Card', value: 85.6 / 54 },
]

function loadSavedPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_PREFS
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_PREFS
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // ignore storage errors
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = url
  })
}

function getRadianAngle(degreeValue) {
  return (degreeValue * Math.PI) / 180
}

function rotateSize(width, height, rotation) {
  const rotRad = getRadianAngle(rotation)
  return {
    width: Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
    height: Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height),
  }
}

async function transformDataUrl(
  dataUrl,
  { rotation = 0, brightness = 100, contrast = 100, mimeType = 'image/jpeg', pixelCrop = null }
) {
  const img = await loadImage(dataUrl)
  const rotRad = getRadianAngle(rotation)
  const { width: bBoxWidth, height: bBoxHeight } = rotateSize(img.width, img.height, rotation)

  const rotCanvas = document.createElement('canvas')
  rotCanvas.width = Math.max(1, Math.round(bBoxWidth))
  rotCanvas.height = Math.max(1, Math.round(bBoxHeight))

  const rotCtx = rotCanvas.getContext('2d')
  rotCtx.fillStyle = '#ffffff'
  rotCtx.fillRect(0, 0, rotCanvas.width, rotCanvas.height)
  rotCtx.filter = `brightness(${brightness}%) contrast(${contrast}%)`
  rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2)
  rotCtx.rotate(rotRad)
  rotCtx.drawImage(img, -img.width / 2, -img.height / 2)

  let outCanvas = rotCanvas
  if (pixelCrop && pixelCrop.width > 0 && pixelCrop.height > 0) {
    outCanvas = document.createElement('canvas')
    outCanvas.width = Math.max(1, Math.round(pixelCrop.width))
    outCanvas.height = Math.max(1, Math.round(pixelCrop.height))
    const outCtx = outCanvas.getContext('2d')
    outCtx.fillStyle = '#ffffff'
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height)
    outCtx.drawImage(
      rotCanvas,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      outCanvas.width,
      outCanvas.height
    )
  }

  return new Promise((resolve, reject) => {
    outCanvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Failed to render image'))
        const reader = new FileReader()
        reader.onloadend = () => resolve({ blob, dataUrl: reader.result })
        reader.readAsDataURL(blob)
      },
      mimeType,
      0.9
    )
  })
}

const ScannerModal = ({
  open,
  onClose,
  targetDoc = null,
  initialImageFile = null,
  scannerState,
  onRefreshDevices,
  onAttachFile,
}) => {
  const isPhotoOnly = targetDoc?.id === 'photo'
  const [prefs, setPrefs] = useState(() => {
    const saved = loadSavedPrefs()
    if (isPhotoOnly) {
      return {
        ...saved,
        outputFormat: saved.outputFormat === 'pdf' ? 'jpeg' : saved.outputFormat,
        paperSize: saved.paperSize === 'a4' ? 'passport' : saved.paperSize,
      }
    }
    return saved
  })
  const [mode, setMode] = useState('hardware') // 'hardware' | 'camera'
  const [isScanning, setIsScanning] = useState(false)
  const [isAttaching, setIsAttaching] = useState(false)
  const [scanError, setScanError] = useState('')
  const [pages, setPages] = useState([])
  const [activeIdx, setActiveIdx] = useState(0)

  // Interactive crop state
  const [isCropping, setIsCropping] = useState(false)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [aspectPreset, setAspectPreset] = useState(isPhotoOnly ? 'passport' : 'a4')
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null)

  // Camera refs
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraError, setCameraError] = useState('')

  const devices = useMemo(() => scannerState?.devices || [], [scannerState?.devices])
  const printers = scannerState?.printers || []
  const imagingDevices = scannerState?.imagingDevices || []
  const selectedDevice = devices.find((d) => d.id === prefs.deviceId) || devices[0] || null

  const updatePref = useCallback((key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      savePrefs(next)
      return next
    })
  }, [])

  // Load existing image file if opened in Edit/Crop mode
  useEffect(() => {
    if (!open || !initialImageFile) return
    let cancelled = false
    const reader = new FileReader()
    reader.onload = () => {
      if (cancelled || !reader.result) return
      const dataUrl = String(reader.result)
      const mimeType = initialImageFile.type === 'image/png' ? 'image/png' : 'image/jpeg'
      setPages([
        {
          id: `edit_${Date.now()}`,
          sourceDataUrl: dataUrl,
          originalDataUrl: dataUrl,
          previewDataUrl: dataUrl,
          mimeType,
          rotation: 0,
          brightness: 100,
          contrast: 100,
          label: initialImageFile.name || 'Current Image',
        },
      ])
      setActiveIdx(0)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCroppedAreaPixels(null)
      setIsCropping(true)
    }
    reader.readAsDataURL(initialImageFile)
    return () => {
      cancelled = true
    }
  }, [open, initialImageFile])

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  const handleModeChange = (nextMode) => {
    if (nextMode !== 'camera') {
      stopTracks()
      setCameraReady(false)
      setCameraError('')
    }
    setMode(nextMode)
  }

  useEffect(() => {
    if (!open || mode !== 'camera') {
      stopTracks()
      return
    }

    let cancelled = false
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
        setCameraError('')
        setCameraReady(true)
      })
      .catch((err) => {
        if (!cancelled) {
          setCameraReady(false)
          setCameraError(err?.message || 'Camera access denied or no webcam found.')
        }
      })

    return () => {
      cancelled = true
      stopTracks()
    }
  }, [open, mode, stopTracks])

  const addScannedPage = (dataUrl, mimeType, label) => {
    const newPage = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sourceDataUrl: dataUrl,
      originalDataUrl: dataUrl,
      previewDataUrl: dataUrl,
      mimeType,
      rotation: 0,
      brightness: 100,
      contrast: 100,
      label,
    }
    setPages((prev) => {
      const next = [...prev, newPage]
      setActiveIdx(next.length - 1)
      return next
    })
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
    if (isPhotoOnly) {
      setAspectPreset('passport')
      setIsCropping(true)
    } else {
      setIsCropping(false)
    }
  }

  const handleHardwareScan = async () => {
    setScanError('')
    setIsScanning(true)
    try {
      const formatForScanner = prefs.outputFormat === 'png' ? 'png' : 'jpeg'
      const res = await scanWithHardware({
        deviceId: selectedDevice?.id || prefs.deviceId || '',
        dpi: Number(prefs.dpi) || 300,
        colorMode: prefs.colorMode || 'color',
        source: prefs.source || 'flatbed',
        paperSize: prefs.paperSize || 'a4',
        format: formatForScanner,
        useNativeDialog: Boolean(prefs.useNativeDialog),
      })

      const data = res?.data
      if (!data?.dataUrl) {
        throw new Error('Scanner returned an empty image.')
      }

      addScannedPage(
        data.dataUrl,
        data.mimeType || 'image/jpeg',
        `Page ${pages.length + 1} (${data.dpi || prefs.dpi} DPI)`
      )
    } catch (err) {
      setScanError(err?.message || 'Scan failed. Check scanner connection and drivers.')
    } finally {
      setIsScanning(false)
    }
  }

  const handleCameraCapture = () => {
    if (!videoRef.current) return
    const video = videoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const mimeType = prefs.outputFormat === 'png' ? 'image/png' : 'image/jpeg'
    const dataUrl = canvas.toDataURL(mimeType, 0.9)

    addScannedPage(dataUrl, mimeType, `Capture ${pages.length + 1}`)
  }

  const updateActivePageAdjustments = async (patch) => {
    const page = pages[activeIdx]
    if (!page) return
    const nextRotation = patch.rotation !== undefined ? patch.rotation : page.rotation
    const nextBrightness = patch.brightness !== undefined ? patch.brightness : page.brightness
    const nextContrast = patch.contrast !== undefined ? patch.contrast : page.contrast

    if (isCropping) {
      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activeIdx
            ? {
                ...p,
                rotation: nextRotation,
                brightness: nextBrightness,
                contrast: nextContrast,
              }
            : p
        )
      )
      return
    }

    try {
      const rendered = await transformDataUrl(page.originalDataUrl, {
        rotation: nextRotation,
        brightness: nextBrightness,
        contrast: nextContrast,
        mimeType: page.mimeType,
      })
      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activeIdx
            ? {
                ...p,
                rotation: nextRotation,
                brightness: nextBrightness,
                contrast: nextContrast,
                previewDataUrl: rendered.dataUrl,
              }
            : p
        )
      )
    } catch (err) {
      setScanError(err?.message || 'Could not adjust scanned image.')
    }
  }

  const startCropping = () => {
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
    setIsCropping(true)
  }

  const applyCrop = async () => {
    const page = pages[activeIdx]
    if (!page) return null
    try {
      const rendered = await transformDataUrl(page.originalDataUrl, {
        rotation: page.rotation,
        brightness: page.brightness,
        contrast: page.contrast,
        mimeType: page.mimeType,
        pixelCrop: croppedAreaPixels,
      })
      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activeIdx
            ? {
                ...p,
                originalDataUrl: rendered.dataUrl,
                previewDataUrl: rendered.dataUrl,
                rotation: 0,
                brightness: 100,
                contrast: 100,
              }
            : p
        )
      )
      setIsCropping(false)
      setCroppedAreaPixels(null)
      setZoom(1)
      setCrop({ x: 0, y: 0 })
      return rendered
    } catch (err) {
      setScanError(err?.message || 'Could not crop image.')
      return null
    }
  }

  const resetActivePage = () => {
    const page = pages[activeIdx]
    if (!page) return
    setPages((prev) =>
      prev.map((p, idx) =>
        idx === activeIdx
          ? {
              ...p,
              originalDataUrl: p.sourceDataUrl,
              previewDataUrl: p.sourceDataUrl,
              rotation: 0,
              brightness: 100,
              contrast: 100,
            }
          : p
      )
    )
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedAreaPixels(null)
  }

  const removePage = (idx) => {
    setPages((prev) => {
      const next = prev.filter((_, i) => i !== idx)
      setActiveIdx((curr) => Math.max(0, Math.min(curr, next.length - 1)))
      return next
    })
    setIsCropping(false)
  }

  const handleAttach = async () => {
    if (pages.length === 0 || !targetDoc) return
    setScanError('')
    setIsAttaching(true)
    try {
      let currentPages = pages
      if (isCropping && pages[activeIdx]) {
        const applied = await applyCrop()
        if (applied) {
          currentPages = pages.map((p, idx) =>
            idx === activeIdx
              ? {
                  ...p,
                  originalDataUrl: applied.dataUrl,
                  previewDataUrl: applied.dataUrl,
                  rotation: 0,
                  brightness: 100,
                  contrast: 100,
                }
              : p
          )
        }
      }

      const baseName = `${targetDoc.id}_scan_${Date.now()}`
      const wantPdf = !isPhotoOnly && (prefs.outputFormat === 'pdf' || currentPages.length > 1)

      if (wantPdf) {
        const pageFiles = await Promise.all(
          currentPages.map(async (p, idx) => {
            const rendered = await transformDataUrl(p.originalDataUrl, {
              rotation: p.rotation,
              brightness: p.brightness,
              contrast: p.contrast,
              mimeType: 'image/jpeg',
            })
            return new File([rendered.blob], `page_${idx + 1}.jpg`, { type: 'image/jpeg' })
          })
        )
        const pdfBlob = await combinePagesToPdf(pageFiles)
        if (pdfBlob.size > 5 * 1024 * 1024) {
          throw new Error('Combined PDF exceeds 5MB limit. Try lowering DPI to 150 or 200.')
        }
        const pdfFile = new File([pdfBlob], `${baseName}.pdf`, { type: 'application/pdf' })
        onAttachFile(targetDoc.id, pdfFile)
      } else {
        const p = currentPages[0]
        const mimeType = prefs.outputFormat === 'png' ? 'image/png' : 'image/jpeg'
        const ext = mimeType === 'image/png' ? 'png' : 'jpg'
        const rendered = await transformDataUrl(p.originalDataUrl, {
          rotation: p.rotation,
          brightness: p.brightness,
          contrast: p.contrast,
          mimeType,
        })
        if (rendered.blob.size > 5 * 1024 * 1024) {
          throw new Error('Scanned image exceeds 5MB limit. Try lowering DPI or choosing JPEG.')
        }
        const imgFile = new File([rendered.blob], `${baseName}.${ext}`, { type: mimeType })
        onAttachFile(targetDoc.id, imgFile)
      }

      onClose()
    } catch (err) {
      setScanError(err?.message || 'Failed to prepare scanned document.')
    } finally {
      setIsAttaching(false)
    }
  }

  const activePage = pages[activeIdx] || null
  const currentAspect = ASPECT_PRESETS.find((a) => a.id === aspectPreset)?.value || 3 / 4

  const modalTitle = targetDoc
    ? `${initialImageFile ? 'Crop & Adjust' : 'Scanner Setup & Scan'} — ${targetDoc.label}`
    : 'Printer & Scanner Setup'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={modalTitle}
      size="xl"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            {targetDoc ? (
              <span>
                Target: <strong style={{ color: 'var(--color-text-primary)' }}>{targetDoc.label}</strong>
                {pages.length > 0 && ` • ${pages.length} page${pages.length > 1 ? 's' : ''} ready`}
              </span>
            ) : (
              <span>Preferences are saved automatically for future scans.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              {targetDoc ? 'Cancel' : 'Done'}
            </Button>
            {targetDoc && (
              <Button
                type="button"
                disabled={pages.length === 0 || isAttaching}
                loading={isAttaching}
                onClick={handleAttach}
              >
                {pages.length > 1 || (!isPhotoOnly && prefs.outputFormat === 'pdf')
                  ? 'Save PDF & Attach'
                  : 'Attach Scanned File'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Printer / Scanner Setup */}
        <div className="lg:col-span-5 space-y-4">
          {/* Mode Tabs */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl border"
            style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <button
              type="button"
              onClick={() => handleModeChange('hardware')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'hardware' ? 'bg-white dark:bg-gray-800 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-500'
              }`}
            >
              <Printer size={14} /> Hardware Scanner
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('camera')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                mode === 'camera' ? 'bg-white dark:bg-gray-800 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-500'
              }`}
            >
              <Camera size={14} /> Camera Scan
            </button>
          </div>

          {mode === 'hardware' ? (
            <div
              className="p-4 rounded-2xl border space-y-3"
              style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-secondary)' }}>
                  Scanner Device (WIA)
                </span>
                <button
                  type="button"
                  onClick={onRefreshDevices}
                  disabled={scannerState?.loading}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                >
                  <RefreshCw size={12} className={scannerState?.loading ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>

              {devices.length > 0 ? (
                <div className="space-y-2">
                  <select
                    value={selectedDevice?.id || ''}
                    onChange={(e) => updatePref('deviceId', e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.type})
                      </option>
                    ))}
                  </select>
                  {selectedDevice && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 size={12} /> Connected
                      </span>
                      {selectedDevice.manufacturer && <span>• {selectedDevice.manufacturer}</span>}
                      <span>• {selectedDevice.minDpi}–{selectedDevice.maxDpi} DPI</span>
                      {selectedDevice.supportsFeeder && <span>• ADF Ready</span>}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-900/20 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">No active WIA scanner detected</p>
                      <p className="text-[11px] opacity-85 mt-0.5">
                        Power on your printer/scanner, connect USB or Wi-Fi, then click Refresh.
                      </p>
                    </div>
                  </div>
                  {(printers.length > 0 || imagingDevices.length > 0) && (
                    <div className="pt-2 border-t border-amber-200/70 dark:border-amber-800/40 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        Installed Printers &amp; Imaging Hardware
                      </p>
                      {imagingDevices.map((imgDev, i) => (
                        <div key={`img-${i}`} className="flex items-center justify-between text-[11px] text-amber-900 dark:text-amber-200">
                          <span className="truncate font-medium">{imgDev.FriendlyName}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-800/50">
                            {imgDev.Status === 'OK' ? 'Ready' : 'Offline'}
                          </span>
                        </div>
                      ))}
                      {printers.map((p, i) => (
                        <div key={`${p.Name}-${i}`} className="flex items-center justify-between text-[11px] text-amber-900 dark:text-amber-200">
                          <span className="truncate font-medium">{p.Name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-800/50">
                            {p.WorkOffline ? 'Offline' : p.PortName || 'Installed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Scan Preferences */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                    Color Mode
                  </label>
                  <select
                    value={prefs.colorMode}
                    onChange={(e) => updatePref('colorMode', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border outline-none"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  >
                    <option value="color">Color</option>
                    <option value="grayscale">Grayscale</option>
                    <option value="bw">Black &amp; White</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                    Resolution
                  </label>
                  <select
                    value={prefs.dpi}
                    onChange={(e) => updatePref('dpi', Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border outline-none"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  >
                    <option value={150}>150 DPI (Fast)</option>
                    <option value={200}>200 DPI (Standard)</option>
                    <option value={300}>300 DPI (High)</option>
                    <option value={600}>600 DPI (Photo)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                    Paper Size
                  </label>
                  <select
                    value={prefs.paperSize}
                    onChange={(e) => updatePref('paperSize', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border outline-none"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="letter">Letter (8.5 × 11 in)</option>
                    <option value="legal">Legal (8.5 × 14 in)</option>
                    <option value="passport">Passport Photo</option>
                    <option value="auto">Full Scanner Bed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                    Source
                  </label>
                  <select
                    value={prefs.source}
                    onChange={(e) => updatePref('source', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border outline-none"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                  >
                    <option value="flatbed">Flatbed</option>
                    <option value="feeder" disabled={selectedDevice && !selectedDevice.supportsFeeder}>
                      Document Feeder (ADF)
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--color-text-secondary)' }}>
                  Output Format
                </label>
                <select
                  value={isPhotoOnly && prefs.outputFormat === 'pdf' ? 'jpeg' : prefs.outputFormat}
                  onChange={(e) => updatePref('outputFormat', e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-xl border outline-none"
                  style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                >
                  <option value="jpeg">JPEG Image (.jpg)</option>
                  <option value="png">PNG Image (.png)</option>
                  {!isPhotoOnly && <option value="pdf">Multi-page PDF (.pdf)</option>}
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer pt-1" style={{ color: 'var(--color-text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(prefs.useNativeDialog)}
                  onChange={(e) => updatePref('useNativeDialog', e.target.checked)}
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                Use Windows native scanner dialog
              </label>

              {targetDoc && (
                <Button
                  type="button"
                  icon={isScanning ? Loader2 : ScanLine}
                  loading={isScanning}
                  disabled={isScanning || (!prefs.useNativeDialog && devices.length === 0)}
                  onClick={handleHardwareScan}
                  className="w-full"
                >
                  {pages.length > 0 ? 'Scan Another Page' : 'Start Scan'}
                </Button>
              )}
            </div>
          ) : (
            <div
              className="p-4 rounded-2xl border space-y-3"
              style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] flex items-center justify-center">
                {cameraError ? (
                  <p className="text-xs text-red-300 px-4 text-center">{cameraError}</p>
                ) : (
                  <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                )}
              </div>
              {targetDoc && (
                <Button
                  type="button"
                  icon={Camera}
                  disabled={!cameraReady}
                  onClick={handleCameraCapture}
                  className="w-full"
                >
                  {pages.length > 0 ? 'Capture Next Page' : 'Capture Document'}
                </Button>
              )}
            </div>
          )}

          {scanError && (
            <div className="p-3 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}
        </div>

        {/* Right: Scan Preview, Crop, Rotate & Adjustments */}
        <div
          className="lg:col-span-7 rounded-2xl border p-4 flex flex-col justify-between min-h-[420px]"
          style={{ backgroundColor: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
        >
          {activePage ? (
            <>
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
                <span className="text-xs font-semibold truncate max-w-[180px]" style={{ color: 'var(--color-text-primary)' }}>
                  {activePage.label}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isCropping ? (
                    <>
                      <button
                        type="button"
                        onClick={applyCrop}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                      >
                        <Check size={13} /> Apply Crop
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCropping(false)}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold hover:opacity-80"
                        style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={startCropping}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:opacity-80"
                      style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
                      title="Crop & Straighten"
                    >
                      <Crop size={13} /> Crop
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => updateActivePageAdjustments({ rotation: activePage.rotation - 90 })}
                    className="p-1.5 rounded-lg border text-xs hover:opacity-80"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                    title="Rotate Left 90°"
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActivePageAdjustments({ rotation: activePage.rotation + 90 })}
                    className="p-1.5 rounded-lg border text-xs hover:opacity-80"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-primary)' }}
                    title="Rotate Right 90°"
                  >
                    <RotateCw size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={resetActivePage}
                    className="p-1.5 rounded-lg border text-xs hover:opacity-80"
                    style={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                    title="Reset to original scan"
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePage(activeIdx)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20"
                    title="Remove Page"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Main Preview or Interactive Cropper */}
              {isCropping ? (
                <div className="space-y-3 py-3 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ASPECT_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setAspectPreset(preset.id)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          aspectPreset === preset.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'hover:opacity-80'
                        }`}
                        style={
                          aspectPreset === preset.id
                            ? undefined
                            : {
                                backgroundColor: 'var(--color-surface)',
                                borderColor: 'var(--color-border)',
                                color: 'var(--color-text-secondary)',
                              }
                        }
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative h-[260px] w-full rounded-xl overflow-hidden bg-gray-900/90 border" style={{ borderColor: 'var(--color-border)' }}>
                    <Cropper
                      image={activePage.originalDataUrl}
                      crop={crop}
                      zoom={zoom}
                      rotation={activePage.rotation}
                      aspect={currentAspect}
                      minZoom={0.5}
                      maxZoom={4}
                      restrictPosition={false}
                      onCropChange={setCrop}
                      onZoomChange={setZoom}
                      onRotationChange={(rot) => updateActivePageAdjustments({ rotation: rot })}
                      onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
                      style={{
                        mediaStyle: {
                          filter: `brightness(${activePage.brightness}%) contrast(${activePage.contrast}%)`,
                        },
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <label className="flex items-center gap-2" style={{ color: 'var(--color-text-secondary)' }}>
                      <span>Zoom</span>
                      <input
                        type="range"
                        min={0.5}
                        max={4}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="flex-1"
                      />
                      <span className="w-9 text-right">{Math.round(zoom * 100)}%</span>
                    </label>
                    <label className="flex items-center gap-2" style={{ color: 'var(--color-text-secondary)' }}>
                      <span>Angle</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={activePage.rotation}
                        onChange={(e) => updateActivePageAdjustments({ rotation: Number(e.target.value) })}
                        className="flex-1"
                      />
                      <span className="w-9 text-right">{activePage.rotation}°</span>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center py-3 overflow-hidden">
                  <img
                    src={activePage.previewDataUrl}
                    alt={activePage.label}
                    className="max-h-[290px] max-w-full rounded-lg shadow-md object-contain border"
                    style={{ borderColor: 'var(--color-border)' }}
                  />
                </div>
              )}

              {/* Brightness / Contrast & Multi-page Strip */}
              <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <label className="flex items-center gap-2" style={{ color: 'var(--color-text-secondary)' }}>
                    <SlidersHorizontal size={12} />
                    <span>Brightness</span>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      value={activePage.brightness}
                      onChange={(e) => updateActivePageAdjustments({ brightness: Number(e.target.value) })}
                      className="flex-1"
                    />
                  </label>
                  <label className="flex items-center gap-2" style={{ color: 'var(--color-text-secondary)' }}>
                    <span>Contrast</span>
                    <input
                      type="range"
                      min={60}
                      max={180}
                      value={activePage.contrast}
                      onChange={(e) => updateActivePageAdjustments({ contrast: Number(e.target.value) })}
                      className="flex-1"
                    />
                  </label>
                </div>

                {pages.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {pages.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActiveIdx(idx)
                          setIsCropping(false)
                        }}
                        className={`relative shrink-0 w-14 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                          idx === activeIdx ? 'border-indigo-500 ring-2 ring-indigo-500/25' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={p.previewDataUrl} alt={`Page ${idx + 1}`} className="w-full h-full object-cover" />
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[9px] text-white text-center py-0.5">
                          P{idx + 1}
                        </span>
                      </button>
                    ))}
                    {!isPhotoOnly && (
                      <button
                        type="button"
                        onClick={mode === 'hardware' ? handleHardwareScan : handleCameraCapture}
                        disabled={isScanning || (mode === 'camera' && !cameraReady) || (mode === 'hardware' && !prefs.useNativeDialog && devices.length === 0)}
                        className="shrink-0 w-14 h-16 rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1 text-[10px] font-semibold disabled:opacity-40"
                        style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                        title="Add another page"
                      >
                        <Plus size={14} /> Add
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                {isScanning ? <Loader2 size={26} className="animate-spin" /> : <FileText size={26} />}
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                  {isScanning
                    ? 'Scanning document from hardware...'
                    : targetDoc
                      ? 'Ready to scan document'
                      : 'Configure your scanner preferences'}
                </p>
                <p className="text-xs mt-1 max-w-sm" style={{ color: 'var(--color-text-secondary)' }}>
                  {targetDoc
                    ? 'Choose your scanner settings on the left and click Start Scan (or switch to Camera Scan) to crop, rotate, adjust, and attach.'
                    : 'Select your preferred scanner, DPI, color mode, and paper size. Click Done, then use the Scan button on any document card.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default ScannerModal
