import type { CallVideoBackgroundPreference } from '@agencyos/types'

interface VideoBackgroundHydrationDependencies {
  load: () => Promise<CallVideoBackgroundPreference | null>
  getLocal: () => CallVideoBackgroundPreference
  commit: (preference: CallVideoBackgroundPreference) => void
}

export async function hydrateVideoBackgroundPreference({
  load,
  getLocal,
  commit,
}: VideoBackgroundHydrationDependencies): Promise<CallVideoBackgroundPreference> {
  const local = getLocal()
  try {
    const account = await load()
    if (!account) return local
    commit(account)
    return account
  } catch {
    return local
  }
}
