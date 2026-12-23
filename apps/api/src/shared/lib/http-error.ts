export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export const badRequest = (code: string, message: string) => new HttpError(400, code, message)
export const unauthorized = (code: string, message: string) => new HttpError(401, code, message)
export const forbidden = (message = 'Forbidden', code = 'FORBIDDEN') =>
  new HttpError(403, code, message)
export const notFound = (message = 'Not found', code = 'NOT_FOUND') =>
  new HttpError(404, code, message)
