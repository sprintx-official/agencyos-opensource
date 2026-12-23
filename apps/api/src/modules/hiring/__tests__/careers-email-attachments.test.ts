import { describe, expect, it } from 'vitest'
import {
  DOCX_MIME,
  MAX_RESUME_BYTES,
  chooseDefaultAttachment,
  isSupportedResumeAttachment,
  type GraphFileAttachment,
} from '../careers-email-attachments'

function file(
  id: string,
  name: string,
  contentType: string,
  options: Partial<GraphFileAttachment> = {},
): GraphFileAttachment {
  return {
    '@odata.type': '#microsoft.graph.fileAttachment',
    id,
    name,
    contentType,
    size: 1024,
    isInline: false,
    ...options,
  }
}

describe('careers email resume attachments', () => {
  it('accepts non-inline PDF and DOCX files at the size boundary', () => {
    expect(isSupportedResumeAttachment(file('pdf', 'resume.pdf', 'application/pdf'))).toBe(true)
    expect(
      isSupportedResumeAttachment(file('docx', 'CV.DOCX', DOCX_MIME, { size: MAX_RESUME_BYTES })),
    ).toBe(true)
  })

  it('accepts a generic MIME only when the filename has an allowed suffix', () => {
    expect(
      isSupportedResumeAttachment(file('generic', 'candidate.pdf', 'application/octet-stream')),
    ).toBe(true)
    expect(
      isSupportedResumeAttachment(file('wrong', 'candidate.exe', 'application/octet-stream')),
    ).toBe(false)
  })

  it('rejects legacy, disguised, inline, oversize, and non-file attachments', () => {
    expect(isSupportedResumeAttachment(file('doc', 'resume.doc', 'application/msword'))).toBe(false)
    expect(isSupportedResumeAttachment(file('exe', 'resume.pdf.exe', 'application/pdf'))).toBe(
      false,
    )
    expect(
      isSupportedResumeAttachment(
        file('inline', 'resume.pdf', 'application/pdf', { isInline: true }),
      ),
    ).toBe(false)
    expect(
      isSupportedResumeAttachment(
        file('large', 'resume.pdf', 'application/pdf', { size: MAX_RESUME_BYTES + 1 }),
      ),
    ).toBe(false)
    expect(
      isSupportedResumeAttachment(
        file('item', 'resume.pdf', 'application/pdf', {
          '@odata.type': '#microsoft.graph.itemAttachment',
        }),
      ),
    ).toBe(false)
  })

  it('prefers a resume-signaled filename and otherwise preserves mailbox order', () => {
    const portfolio = file('portfolio', 'portfolio.pdf', 'application/pdf')
    const cv = file('cv', 'ada_cv.pdf', 'application/pdf')
    const cover = file('cover', 'cover-letter.pdf', 'application/pdf')

    expect(chooseDefaultAttachment([portfolio, cv])?.id).toBe('cv')
    expect(chooseDefaultAttachment([portfolio, cover])?.id).toBe('portfolio')
    expect(chooseDefaultAttachment([])).toBeNull()
  })
})
