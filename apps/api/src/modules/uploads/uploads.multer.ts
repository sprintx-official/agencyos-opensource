import multer from 'multer'

export const upload = multer({
  storage: multer.memoryStorage(),
  // 100 MB matches WhatsApp's own per-media share limit, so anything in a
  // WhatsApp "Export with media" zip fits.
  limits: { fileSize: 100 * 1024 * 1024, files: 50 },
  defParamCharset: 'utf8',
})
