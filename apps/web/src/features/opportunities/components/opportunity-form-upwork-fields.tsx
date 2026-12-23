import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { SelectMenu } from '@/shared/components/select-menu'
import {
  BUDGET_TYPE_OPTIONS,
  dividerCls,
  inputCls,
  labelCls,
  sectionCls,
} from './opportunity-form-styles'

const EXPERIENCE_OPTIONS = [
  { value: '', label: '--' },
  { value: 'Entry', label: 'Entry' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Expert', label: 'Expert' },
]

const PROJECT_TYPE_OPTIONS = [
  { value: '', label: '--' },
  { value: 'One-time project', label: 'One-time project' },
  { value: 'Ongoing project', label: 'Ongoing project' },
]

const WORKLOAD_OPTIONS = [
  { value: '', label: '--' },
  { value: 'Full-time', label: 'Full-time' },
  { value: 'Part-time', label: 'Part-time' },
  { value: 'As needed', label: 'As needed' },
]

interface UpworkFieldsProps {
  experienceLevel: string
  setExperienceLevel: (v: string) => void
  projectType: string
  setProjectType: (v: string) => void
  connectsRequired: string
  setConnectsRequired: (v: string) => void
  workload: string
  setWorkload: (v: string) => void
}

export function UpworkFields(p: UpworkFieldsProps) {
  return (
    <div className={`${sectionCls} ${dividerCls}`}>
      <p className="text-xs font-semibold text-muted uppercase tracking-wide">Upwork Details</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Experience Level</label>
          <SelectMenu
            value={p.experienceLevel}
            options={EXPERIENCE_OPTIONS}
            onChange={p.setExperienceLevel}
            ariaLabel="Experience Level"
          />
        </div>
        <div>
          <label className={labelCls}>Project Type</label>
          <SelectMenu
            value={p.projectType}
            options={PROJECT_TYPE_OPTIONS}
            onChange={p.setProjectType}
            ariaLabel="Project Type"
          />
        </div>
        <div>
          <label className={labelCls}>Connects Required</label>
          <input
            className={inputCls}
            type="number"
            placeholder="e.g. 6"
            value={p.connectsRequired}
            onChange={(e) => p.setConnectsRequired(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Workload</label>
          <SelectMenu
            value={p.workload}
            options={WORKLOAD_OPTIONS}
            onChange={p.setWorkload}
            ariaLabel="Workload"
          />
        </div>
      </div>
    </div>
  )
}

interface UpworkBudgetFieldsProps {
  budget: string
  setBudget: (v: string) => void
  budgetType: string
  setBudgetType: (v: string) => void
  duration: string
  setDuration: (v: string) => void
  category: string
  setCategory: (v: string) => void
  subcategory: string
  setSubcategory: (v: string) => void
  techStack: string
  setTechStack: (v: string) => void
  sourceUrl: string
  setSourceUrl: (v: string) => void
  postedAt: string
  setPostedAt: (v: string) => void
}

export function UpworkBudgetFields(p: UpworkBudgetFieldsProps) {
  return (
    <div className={`${sectionCls} ${dividerCls}`}>
      <div className="grid grid-cols-4 gap-3">
        <div>
          <label className={labelCls}>Budget</label>
          <input
            className={inputCls}
            type="number"
            placeholder="e.g. 5000"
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
          <label className={labelCls}>Duration</label>
          <input
            className={inputCls}
            placeholder="e.g. 1 to 3 months"
            value={p.duration}
            onChange={(e) => p.setDuration(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Category</label>
          <input
            className={inputCls}
            placeholder="e.g. Web Development"
            value={p.category}
            onChange={(e) => p.setCategory(e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Subcategory</label>
          <input
            className={inputCls}
            placeholder="e.g. Frontend"
            value={p.subcategory}
            onChange={(e) => p.setSubcategory(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Tech Stack (comma-separated)</label>
          <input
            className={inputCls}
            placeholder="react, typescript, tailwind"
            value={p.techStack}
            onChange={(e) => p.setTechStack(e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Job URL</label>
          <input
            className={inputCls}
            placeholder="https://upwork.com/jobs/~..."
            value={p.sourceUrl}
            onChange={(e) => p.setSourceUrl(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Posted Date</label>
          <DateInput
            className={inputCls}
            type="date"
            value={p.postedAt}
            onChange={(e) => p.setPostedAt(e.target.value)}
          />
        </div>
      </div>
    </div>
  )
}
