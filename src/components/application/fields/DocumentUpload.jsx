import { useRef } from 'react'
import { Upload, FileText, X } from 'lucide-react'
import { useFormContext } from 'react-hook-form'
import { ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES, MAX_FILE_SIZE_MB } from '../../../utils/applicationConfig'
import { FieldError, RequiredMark } from './FormSection'

function isAllowed(file) {
  const name = file.name.toLowerCase()
  const extOk = ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))
  const mimeOk = !file.type || ALLOWED_MIME_TYPES.includes(file.type)
  return extOk && mimeOk
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function DocumentUpload({ name, label, required = false, hint, t }) {
  const inputRef = useRef(null)
  const {
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useFormContext()
  const file = watch(name)
  const error = name.split('.').reduce((acc, key) => acc?.[key], errors)
  const errorId = `${name}-error`

  const onSelect = (next) => {
    if (!next) return
    if (!isAllowed(next)) {
      setError(name, { type: 'manual', message: t('upload.fileType') })
      return
    }
    if (next.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setError(name, { type: 'manual', message: t('upload.fileTooLarge', { size: MAX_FILE_SIZE_MB }) })
      return
    }
    clearErrors(name)
    setValue(name, next, { shouldDirty: true, shouldValidate: true })
  }

  return (
    <div className="min-w-0 w-full max-w-full">
      <p className="mb-1.5 text-[14px] font-medium text-[#111814]">
        {label}
        {required ? <RequiredMark /> : null}
        {hint ? <span className="ml-2 text-[12px] font-normal text-[#68736C]">{hint}</span> : null}
      </p>
      {file ? (
        <div className="flex min-w-0 w-full max-w-full items-center gap-2 rounded-[12px] border border-[#DDE4DF] bg-white px-3 py-3 sm:gap-3 sm:px-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E9F8EF] text-[#0F6B4F]">
              <FileText className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="truncate text-[14px] font-medium text-[#111814]" title={file.name}>
                {file.name}
              </p>
              <p className="text-[12px] text-[#68736C]">{formatSize(file.size)}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              className="px-1 text-[13px] font-medium text-[#0F6B4F]"
              onClick={() => inputRef.current?.click()}
            >
              {t('upload.replace')}
            </button>
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-full text-[#68736C] hover:bg-[#FAFBFA]"
              aria-label={t('remove')}
              onClick={() => setValue(name, null, { shouldDirty: true })}
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            onSelect(event.dataTransfer.files?.[0])
          }}
          className={`box-border flex min-h-[120px] w-full max-w-full flex-col items-center justify-center rounded-[12px] border border-dashed bg-white px-3 py-5 text-center sm:px-4 sm:py-6 ${
            error?.message ? 'border-[#E4A0A0]' : 'border-[#D5DDD8]'
          }`}
        >
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-[#E9F8EF] text-[#0F6B4F]">
            <Upload className="size-4" aria-hidden="true" />
          </span>
          <span className="mt-3 max-w-full text-[14px] font-medium text-[#111814]">{t('upload.drag')}</span>
          <span className="mt-1 max-w-full break-words text-[12.5px] leading-snug text-[#68736C]">
            {t('upload.accepted')}
          </span>
        </button>
      )}
      <input
        ref={inputRef}
        id={name}
        type="file"
        accept={ALLOWED_EXTENSIONS.join(',')}
        className="sr-only"
        onChange={(event) => {
          onSelect(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <FieldError id={errorId} message={error?.message} />
    </div>
  )
}
