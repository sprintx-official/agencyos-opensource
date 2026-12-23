import { signAllAvatars } from '../lib/avatar'

// Call immediately before res.json(...) to sign any avatar URLs in the payload.
export async function withSignedAvatars<T>(payload: T): Promise<T> {
  return signAllAvatars(payload)
}
