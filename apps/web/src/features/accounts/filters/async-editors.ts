import type { AsyncEditorRegistry } from '@/shared/components/filter'
import {
  CountryEditor,
  OwnerEditor,
  SalesChannelEditor,
  TagEditor,
} from './async-editor-components'

export const ACCOUNT_ASYNC_EDITORS: AsyncEditorRegistry = {
  'account:multi-owner': OwnerEditor,
  'account:multi-creator': OwnerEditor,
  'account:multi-tag': TagEditor,
  'account:multi-country': CountryEditor,
  'account:multi-channel': SalesChannelEditor,
}
