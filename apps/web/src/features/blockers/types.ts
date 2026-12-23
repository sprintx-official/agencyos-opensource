import type { BlockerInfo } from '@agencyos/types'

export type {
  BlockerInfo,
  BlockerStatus,
  UserInfo,
  BlockerDeliverableOption,
} from '@agencyos/types'

export type AccountRef = NonNullable<BlockerInfo['account']>

export interface ProjectOption {
  id: string
  name: string
  accountId: string
}
