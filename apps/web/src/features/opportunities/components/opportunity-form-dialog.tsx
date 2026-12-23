import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useMemo, useState } from 'react'
import { CreatableSelect } from '@/shared/components/creatable-select'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import { UpworkFields, UpworkBudgetFields } from './opportunity-form-upwork-fields'
import { FiverrFields, FiverrBudgetFields } from './opportunity-form-fiverr-fields'
import { ClientInfoSection } from './opportunity-form-client-info'
import { GenericBudgetFields, MoreFieldsCollapsible } from './opportunity-form-budget-fields'
import { useOpportunityForm } from './use-opportunity-form'
import { useSalesChannels } from '../hooks/use-sales-channels'
import type { OpportunityType, Platform } from '../types'

const TYPES: { value: OpportunityType; label: string; helper: string }[] = [
  { value: 'JOB', label: 'Job', helper: 'Platform posting we apply to (Upwork, Fiverr…)' },
  {
    value: 'INBOUND_INQUIRY',
    label: 'Inbound Inquiry',
    helper: 'Client reached out to us directly',
  },
  {
    value: 'OUTBOUND_INQUIRY',
    label: 'Outbound Inquiry',
    helper: 'We reached out to them first',
  },
]

const PLATFORMS = [
  { value: 'UPWORK', label: 'Upwork' },
  { value: 'FIVERR', label: 'Fiverr' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'TELEGRAM', label: 'Telegram' },
  { value: 'SLACK', label: 'Slack' },
] as const

const labelCls = 'block text-xs font-medium text-muted mb-1'
const inputCls =
  'w-full bg-white border border-border rounded-lg px-3 py-2 text-sm text-ink placeholder:text-muted/50 focus:outline-none focus:ring-1 focus:ring-accent/30 focus:border-accent/50'
const sectionCls = 'space-y-3'
const dividerCls = 'border-t border-border/50 pt-4'

interface OpportunityFormDialogProps {
  onClose: () => void
  defaultAccountId?: string
  defaultType?: OpportunityType
}

export function OpportunityFormDialog({
  onClose,
  defaultAccountId,
  defaultType,
}: OpportunityFormDialogProps) {
  const f = useOpportunityForm({ onCreated: onClose, defaultAccountId, defaultType })
  const isGenericLayout = !f.isJob || (f.platform !== 'UPWORK' && f.platform !== 'FIVERR')

  const [showAllChannels, setShowAllChannels] = useState(false)
  const channelPlatform = showAllChannels ? null : (f.platform as Platform | '') || null
  const channelsQuery = useSalesChannels({ platform: channelPlatform })
  const channelOptions = useMemo(() => channelsQuery.data ?? [], [channelsQuery.data])
  const { salesChannelId, setSalesChannelId } = f
  useEffect(() => {
    if (channelsQuery.isLoading) return
    if (!salesChannelId) return
    if (!channelOptions.some((c) => c.id === salesChannelId)) {
      setSalesChannelId('')
    }
  }, [channelsQuery.isLoading, channelOptions, salesChannelId, setSalesChannelId])

  return (
    <Modal open={true} onClose={onClose}>
      <div className="relative bg-white border border-border rounded-xl shadow-xl w-full max-w-3xl mx-4 sm:mx-0 max-h-[85vh] overflow-y-auto modal-panel">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Add Opportunity
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-muted hover:text-ink hover:bg-warm rounded-md transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={f.handleSubmit} className="p-5 space-y-4">
          <div className={sectionCls}>
            <div>
              <label className={labelCls}>
                Type <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      f.setType(t.value)
                      // Inquiries must not inherit UPWORK: the archive cron deletes by platform=UPWORK.
                      f.setPlatform(t.value === 'JOB' ? 'UPWORK' : '')
                    }}
                    className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                      f.type === t.value
                        ? 'border-accent bg-accent/5 text-ink'
                        : 'border-border bg-white text-muted hover:border-border/80 hover:bg-warm/40'
                    }`}
                  >
                    <div className="font-medium text-ink">{t.label}</div>
                    <div className="text-[10px] text-muted mt-0.5 leading-snug">{t.helper}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls}>
                Title <span className="text-red-500">*</span>
              </label>
              <input
                className={inputCls}
                placeholder="e.g. Dashboard rebuild for fintech startup"
                value={f.title}
                onChange={(e) => f.setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                className={`${inputCls} min-h-[80px] resize-y`}
                placeholder={
                  f.isJob ? 'Describe what the client needs' : 'What is this opportunity about?'
                }
                value={f.description}
                onChange={(e) => f.setDescription(e.target.value)}
              />
            </div>
            {isGenericLayout ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    {f.isJob ? (
                      <>
                        Platform <span className="text-red-500">*</span>
                      </>
                    ) : (
                      <>Channel (optional)</>
                    )}
                  </label>
                  <SelectMenu
                    ariaLabel="Platform"
                    className="w-full"
                    value={f.platform}
                    onChange={f.setPlatform}
                    options={[
                      ...(f.isJob ? [] : [{ value: '', label: 'No channel' }]),
                      ...PLATFORMS.map((p) => ({ value: p.value, label: p.label })),
                    ]}
                  />
                </div>
                <div>
                  <label className={labelCls}>Received Date</label>
                  <DateInput
                    className={inputCls}
                    type="date"
                    value={f.postedAt}
                    onChange={(e) => f.setPostedAt(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className={labelCls}>
                  Platform <span className="text-red-500">*</span>
                </label>
                <SelectMenu
                  ariaLabel="Platform"
                  className="w-full"
                  value={f.platform}
                  onChange={f.setPlatform}
                  options={PLATFORMS.map((p) => ({ value: p.value, label: p.label }))}
                />
              </div>
            )}
          </div>

          {f.isJob && f.platform === 'UPWORK' && (
            <>
              <UpworkFields
                experienceLevel={f.experienceLevel}
                setExperienceLevel={f.setExperienceLevel}
                projectType={f.projectType}
                setProjectType={f.setProjectType}
                connectsRequired={f.connectsRequired}
                setConnectsRequired={f.setConnectsRequired}
                workload={f.workload}
                setWorkload={f.setWorkload}
              />
              <UpworkBudgetFields
                budget={f.budget}
                setBudget={f.setBudget}
                budgetType={f.budgetType}
                setBudgetType={f.setBudgetType}
                duration={f.duration}
                setDuration={f.setDuration}
                category={f.category}
                setCategory={f.setCategory}
                subcategory={f.subcategory}
                setSubcategory={f.setSubcategory}
                techStack={f.techStack}
                setTechStack={f.setTechStack}
                sourceUrl={f.sourceUrl}
                setSourceUrl={f.setSourceUrl}
                postedAt={f.postedAt}
                setPostedAt={f.setPostedAt}
              />
            </>
          )}

          {f.isJob && f.platform === 'FIVERR' && (
            <>
              <FiverrFields
                frequency={f.frequency}
                setFrequency={f.setFrequency}
                languageRequirements={f.languageRequirements}
                setLanguageRequirements={f.setLanguageRequirements}
                designTopic={f.designTopic}
                setDesignTopic={f.setDesignTopic}
              />
              <FiverrBudgetFields
                budget={f.budget}
                setBudget={f.setBudget}
                budgetType={f.budgetType}
                setBudgetType={f.setBudgetType}
                deliveryDays={f.deliveryDays}
                setDeliveryDays={f.setDeliveryDays}
                category={f.category}
                setCategory={f.setCategory}
                techStack={f.techStack}
                setTechStack={f.setTechStack}
                connectsRequired={f.connectsRequired}
                setConnectsRequired={f.setConnectsRequired}
                references={f.references}
                setReferences={f.setReferences}
                additionalInfo={f.additionalInfo}
                setAdditionalInfo={f.setAdditionalInfo}
              />
            </>
          )}

          {isGenericLayout && (
            <div className={`${sectionCls} ${dividerCls}`}>
              <GenericBudgetFields
                budget={f.budget}
                setBudget={f.setBudget}
                budgetType={f.budgetType}
                setBudgetType={f.setBudgetType}
                duration={f.duration}
                setDuration={f.setDuration}
              />
            </div>
          )}

          <div className={`${sectionCls} ${dividerCls}`}>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Link to Client</label>
                <CreatableSelect
                  options={f.clientOptions}
                  value={f.accountId}
                  onChange={(val) => {
                    f.setAccountId(val)
                    f.setAccountContactId('')
                  }}
                  placeholder="No client"
                  isLoading={f.clientsQuery.isLoading}
                />
              </div>
              <div>
                <label className={labelCls}>Link to Contact</label>
                <CreatableSelect
                  options={f.contactOptions}
                  value={f.accountContactId}
                  onChange={f.setAccountContactId}
                  placeholder={f.accountId ? 'No contact' : 'Select client first'}
                  disabled={!f.accountId}
                  isLoading={f.contactsQuery.isLoading}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={labelCls + ' mb-0'}>Sales Channel (optional)</label>
                {f.platform && (
                  <button
                    type="button"
                    onClick={() => setShowAllChannels((v) => !v)}
                    className="text-[10px] text-muted hover:text-ink underline-offset-2 hover:underline"
                  >
                    {showAllChannels ? 'Filter by platform' : 'Show all platforms'}
                  </button>
                )}
              </div>
              <SelectMenu
                ariaLabel="Sales channel"
                className="w-full"
                value={f.salesChannelId}
                onChange={f.setSalesChannelId}
                disabled={channelsQuery.isLoading}
                options={[
                  { value: '', label: 'No sales channel' },
                  ...channelOptions.map((c) => ({
                    value: c.id,
                    label: `${c.name} · ${c.platform}`,
                  })),
                ]}
              />
            </div>
          </div>

          {f.isJob && (
            <ClientInfoSection
              state={f.clientInfo}
              onChange={(patch) => f.setClientInfo((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {isGenericLayout && (
            <MoreFieldsCollapsible
              techStack={f.techStack}
              setTechStack={f.setTechStack}
              sourceUrl={f.sourceUrl}
              setSourceUrl={f.setSourceUrl}
              references={f.references}
              setReferences={f.setReferences}
              additionalInfo={f.additionalInfo}
              setAdditionalInfo={f.setAdditionalInfo}
            />
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-muted hover:text-ink border border-border rounded-lg hover:bg-warm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={f.createMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-accent hover:bg-accent/90 rounded-lg disabled:opacity-50 transition-colors"
            >
              {f.createMutation.isPending ? 'Creating...' : 'Create Opportunity'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
