import type { PortfolioEntryDetail } from '@agencyos/types'
import { useCaseStudyActions } from '../../hooks/use-case-study'
import { usePortfolioList } from '../../hooks/use-portfolio'
import { CaseStudyEditor } from './case-study-editor'

const noFilters = {}

export function CaseStudyTab({ entry }: { entry: PortfolioEntryDetail }) {
  const actions = useCaseStudyActions(entry.id)
  const list = usePortfolioList(noFilters)
  const busy =
    actions.save.isPending ||
    actions.upload.isPending ||
    actions.remove.isPending ||
    actions.reorder.isPending
  return (
    <CaseStudyEditor
      key={`${entry.id}:${entry.updatedAt}`}
      entry={entry}
      media={{
        onUpload: (role, file, altText) => actions.upload.mutate({ role, file, altText }),
        onUpdateAlt: (assetId, altText) => actions.updateAlt.mutate({ assetId, altText }),
        onDelete: (assetId) => actions.remove.mutate(assetId),
        onReorder: (assetIds) => actions.reorder.mutate(assetIds),
      }}
      nextOptions={(list.data ?? []).map((item) => ({ value: item.id, label: item.title }))}
      onRegenerateToken={() => actions.rotateToken.mutate()}
      onSave={(input) =>
        actions.save.mutateAsync({ ...input, expectedUpdatedAt: entry.updatedAt }).then(
          () => undefined,
          () => undefined,
        )
      }
      regenerating={actions.rotateToken.isPending}
      saving={busy}
    />
  )
}
