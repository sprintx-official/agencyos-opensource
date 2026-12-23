import { CandidateFormField } from './candidate-form-field'
import type { TextFieldRenderer } from './candidate-form-drawer'
import type { CandidateDTO } from '../../types'

interface Props {
  loomLinkError?: string
  text: TextFieldRenderer
  isEdit: boolean
  resumeFileName: CandidateDTO['resumeFileName'] | undefined
  resumeFile: File | null
  onResumeFileChange: (file: File | null) => void
}

export function CandidateResumeFields({
  loomLinkError,
  text,
  isEdit,
  resumeFileName,
  resumeFile,
  onResumeFileChange,
}: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <CandidateFormField label="Loom Link (Optional)" error={loomLinkError}>
        {text('loomLink', { placeholder: 'https://loom.com/share/...' })}
      </CandidateFormField>
      <CandidateFormField label="Resume">
        <input
          type="file"
          accept=".pdf,.doc,.docx"
          onChange={(e) => onResumeFileChange(e.target.files?.[0] ?? null)}
          className="block w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-warm file:text-ink hover:file:bg-warm/70 cursor-pointer"
        />
        {isEdit && resumeFileName && !resumeFile && (
          <p className="text-[11px] text-muted mt-1 truncate">Current: {resumeFileName}</p>
        )}
      </CandidateFormField>
    </div>
  )
}
