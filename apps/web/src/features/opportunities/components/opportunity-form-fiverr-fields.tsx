import { SelectMenu } from '@/shared/components/select-menu'
import {
  BUDGET_TYPE_OPTIONS,
  dividerCls,
  inputCls,
  labelCls,
  sectionCls,
} from './opportunity-form-styles'

interface FiverrFieldsProps {
  frequency: string
  setFrequency: (v: string) => void
  languageRequirements: string
  setLanguageRequirements: (v: string) => void
  designTopic: string
  setDesignTopic: (v: string) => void
}

export function FiverrFields(p: FiverrFieldsProps) {
  return (
    <div className={`${sectionCls} ${dividerCls}`}>
      <p className="text-xs font-semibold text-muted uppercase tracking-wide">Fiverr Details</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Frequency</label>
          <input
            className={inputCls}
            placeholder="e.g. 4 deliveries per week"
            value={p.frequency}
            onChange={(e) => p.setFrequency(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Design Topic</label>
          <input
            className={inputCls}
            placeholder="e.g. Product & UX design"
            value={p.designTopic}
            onChange={(e) => p.setDesignTopic(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className={labelCls}>Language Requirements</label>
        <input
          className={inputCls}
          placeholder="e.g. English: Conversational or better"
          value={p.languageRequirements}
          onChange={(e) => p.setLanguageRequirements(e.target.value)}
        />
      </div>
    </div>
  )
}

interface FiverrBudgetFieldsProps {
  budget: string
  setBudget: (v: string) => void
  budgetType: string
  setBudgetType: (v: string) => void
  deliveryDays: string
  setDeliveryDays: (v: string) => void
  category: string
  setCategory: (v: string) => void
  techStack: string
  setTechStack: (v: string) => void
  connectsRequired: string
  setConnectsRequired: (v: string) => void
  references: string
  setReferences: (v: string) => void
  additionalInfo: string
  setAdditionalInfo: (v: string) => void
}

export function FiverrBudgetFields(p: FiverrBudgetFieldsProps) {
  return (
    <div className={`${sectionCls} ${dividerCls}`}>
      <div className="grid grid-cols-4 gap-3">
        <div>
          <label className={labelCls}>Budget</label>
          <input
            className={inputCls}
            type="number"
            placeholder="e.g. 500"
            value={p.budget}
            onChange={(e) => p.setBudget(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Type</label>
          <SelectMenu
            value={p.budgetType}
            options={BUDGET_TYPE_OPTIONS}
            onChange={p.setBudgetType}
            ariaLabel="Budget type"
          />
        </div>
        <div>
          <label className={labelCls}>Delivery Days</label>
          <input
            className={inputCls}
            type="number"
            placeholder="e.g. 14"
            value={p.deliveryDays}
            onChange={(e) => p.setDeliveryDays(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Category</label>
          <input
            className={inputCls}
            placeholder="e.g. Product & UX design"
            value={p.category}
            onChange={(e) => p.setCategory(e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Tech Stack (comma-separated)</label>
          <input
            className={inputCls}
            placeholder="react, figma, tailwind"
            value={p.techStack}
            onChange={(e) => p.setTechStack(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Response Count</label>
          <input
            className={inputCls}
            type="number"
            placeholder="e.g. 6"
            value={p.connectsRequired}
            onChange={(e) => p.setConnectsRequired(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className={labelCls}>References (one per line)</label>
        <textarea
          className={`${inputCls} min-h-[50px] resize-y`}
          placeholder="Links provided by the client"
          value={p.references}
          onChange={(e) => p.setReferences(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls}>Additional Info</label>
        <textarea
          className={`${inputCls} min-h-[50px] resize-y`}
          placeholder="Any extra details from the brief"
          value={p.additionalInfo}
          onChange={(e) => p.setAdditionalInfo(e.target.value)}
        />
      </div>
    </div>
  )
}
