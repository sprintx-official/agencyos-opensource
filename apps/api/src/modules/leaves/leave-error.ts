export class LeaveError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
