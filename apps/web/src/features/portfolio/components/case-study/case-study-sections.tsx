import type { PortfolioCaseStudy } from '@agencyos/types'
import {
  Field,
  inputClass,
  ListEditor,
  SectionCard,
  StringListEditor,
  TitledListEditor,
} from './case-study-fields'

type Draft = PortfolioCaseStudy
type SetDraft = <K extends keyof Draft>(key: K, value: Draft[K]) => void

export function CaseStudyStorySections({ draft, set }: { draft: Draft; set: SetDraft }) {
  return (
    <>
      <SectionCard title="Project facts" description="Shown in the case-study hero.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Sector" onChange={(v) => set('sector', v)} value={draft.sector} />
          <Field label="What we built" onChange={(v) => set('kind', v)} value={draft.kind} />
        </div>
        <StringListEditor
          items={draft.services}
          label="Services"
          onChange={(v) => set('services', v)}
        />
      </SectionCard>

      <SectionCard title="About">
        <Field
          label="Intro"
          multiline
          onChange={(v) => set('about', { ...draft.about, intro: v })}
          value={draft.about.intro}
        />
        <TitledListEditor
          items={draft.about.parts}
          label="Product parts"
          onChange={(parts) => set('about', { ...draft.about, parts })}
        />
      </SectionCard>

      <SectionCard title="Problem statement">
        <TitledListEditor
          items={draft.problem}
          label="Problems"
          onChange={(v) => set('problem', v)}
        />
      </SectionCard>

      <SectionCard title="Solution overview" description="One block per product or user type.">
        <ListEditor
          create={() => ({ title: '', lead: '', points: [] })}
          items={draft.solution}
          label="Solutions"
          onChange={(v) => set('solution', v)}
          render={(item, update, index) => (
            <>
              <input
                aria-label={`Solutions ${index + 1} title`}
                className={inputClass}
                onChange={(e) => update({ ...item, title: e.target.value })}
                placeholder="Title"
                value={item.title}
              />
              <input
                aria-label={`Solutions ${index + 1} lead`}
                className={inputClass}
                onChange={(e) => update({ ...item, lead: e.target.value })}
                placeholder="Lead"
                value={item.lead}
              />
              <StringListEditor
                items={item.points}
                label={`Solution ${index + 1} points`}
                multiline
                onChange={(points) => update({ ...item, points })}
              />
            </>
          )}
        />
      </SectionCard>

      <SectionCard title="Results and business value" description="One block per audience.">
        <ListEditor
          create={() => ({ audience: '', points: [] })}
          items={draft.results}
          label="Results"
          onChange={(v) => set('results', v)}
          render={(item, update, index) => (
            <>
              <input
                aria-label={`Results ${index + 1} audience`}
                className={inputClass}
                onChange={(e) => update({ ...item, audience: e.target.value })}
                placeholder="Audience, e.g. For schools"
                value={item.audience}
              />
              <TitledListEditor
                items={item.points}
                label={`Result ${index + 1} points`}
                onChange={(points) => update({ ...item, points })}
              />
            </>
          )}
        />
      </SectionCard>

      <SectionCard title="Key challenges">
        <ListEditor
          create={() => ({ challenge: '', fix: '' })}
          items={draft.challenges}
          label="Challenges"
          onChange={(v) => set('challenges', v)}
          render={(item, update, index) => (
            <>
              <input
                aria-label={`Challenges ${index + 1} challenge`}
                className={inputClass}
                onChange={(e) => update({ ...item, challenge: e.target.value })}
                placeholder="Challenge"
                value={item.challenge}
              />
              <textarea
                aria-label={`Challenges ${index + 1} fix`}
                className={`${inputClass} resize-y`}
                onChange={(e) => update({ ...item, fix: e.target.value })}
                placeholder="How we addressed it"
                rows={2}
                value={item.fix}
              />
            </>
          )}
        />
      </SectionCard>

      <SectionCard title="Tech stack and process">
        <ListEditor
          create={() => ({ group: '', items: [] })}
          items={draft.stack}
          label="Stack groups"
          onChange={(v) => set('stack', v)}
          render={(item, update, index) => (
            <>
              <input
                aria-label={`Stack groups ${index + 1} group`}
                className={inputClass}
                onChange={(e) => update({ ...item, group: e.target.value })}
                placeholder="Group, e.g. Frontend"
                value={item.group}
              />
              <StringListEditor
                items={item.items}
                label={`Stack ${index + 1} items`}
                onChange={(items) => update({ ...item, items })}
              />
            </>
          )}
        />
        <ListEditor
          create={() => ({ step: '', items: [] })}
          items={draft.process}
          label="Process steps"
          onChange={(v) => set('process', v)}
          render={(item, update, index) => (
            <>
              <input
                aria-label={`Process steps ${index + 1} step`}
                className={inputClass}
                onChange={(e) => update({ ...item, step: e.target.value })}
                placeholder="Step, e.g. Research"
                value={item.step}
              />
              <StringListEditor
                items={item.items}
                label={`Process ${index + 1} items`}
                onChange={(items) => update({ ...item, items })}
              />
            </>
          )}
        />
      </SectionCard>
    </>
  )
}

const emptyDesign = { font: '', fontNote: '', palette: [], paletteNote: '' }
const emptyQuote = { text: '', name: '', role: '' }

export function CaseStudyDesignQuote({ draft, set }: { draft: Draft; set: SetDraft }) {
  const design = draft.design
  const quote = draft.quote
  return (
    <>
      <SectionCard
        title="Typography and colour"
        action={
          <button
            className="rounded-lg border px-3 py-1.5 text-xs"
            onClick={() => set('design', design ? undefined : emptyDesign)}
            type="button"
          >
            {design ? 'Remove section' : 'Add section'}
          </button>
        }
      >
        {design ? (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Font"
                onChange={(v) => set('design', { ...design, font: v })}
                value={design.font}
              />
              <Field
                label="Font note"
                onChange={(v) => set('design', { ...design, fontNote: v })}
                value={design.fontNote}
              />
            </div>
            <ListEditor
              create={() => ({ name: '', hex: '#' })}
              items={design.palette}
              label="Palette"
              onChange={(palette) => set('design', { ...design, palette })}
              render={(item, update, index) => (
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-8 w-8 shrink-0 rounded border"
                    style={{ background: /^#[0-9a-f]{6}$/i.test(item.hex) ? item.hex : '#fff' }}
                  />
                  <input
                    aria-label={`Palette ${index + 1} name`}
                    className={inputClass}
                    onChange={(e) => update({ ...item, name: e.target.value })}
                    placeholder="Name"
                    value={item.name}
                  />
                  <input
                    aria-label={`Palette ${index + 1} hex`}
                    className={`${inputClass} max-w-32 font-mono`}
                    onChange={(e) => update({ ...item, hex: e.target.value })}
                    value={item.hex}
                  />
                </div>
              )}
            />
            <Field
              label="Palette note"
              multiline
              onChange={(v) => set('design', { ...design, paletteNote: v })}
              value={design.paletteNote}
            />
          </>
        ) : (
          <p className="text-sm text-muted">Not included.</p>
        )}
      </SectionCard>

      <SectionCard
        title="Client quote"
        description="Only with the client's permission. Name and role are hidden on anonymous case studies."
        action={
          <button
            className="rounded-lg border px-3 py-1.5 text-xs"
            onClick={() => set('quote', quote ? undefined : emptyQuote)}
            type="button"
          >
            {quote ? 'Remove quote' : 'Add quote'}
          </button>
        }
      >
        {quote ? (
          <>
            <Field
              label="Quote"
              multiline
              onChange={(v) => set('quote', { ...quote, text: v })}
              value={quote.text}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Name"
                onChange={(v) => set('quote', { ...quote, name: v })}
                value={quote.name}
              />
              <Field
                label="Role"
                onChange={(v) => set('quote', { ...quote, role: v })}
                value={quote.role}
              />
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">No quote.</p>
        )}
      </SectionCard>
    </>
  )
}
