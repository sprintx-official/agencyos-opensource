import { useMemo } from 'react'
import { CreatableSelect } from '@/shared/components/creatable-select'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { COUNTRIES } from '@/shared/lib/countries'
import type { ImportState, ImportAction } from '../types'

interface ImportAccountSectionProps {
  state: ImportState
  dispatch: React.Dispatch<ImportAction>
  accounts: Array<{ id: string; name: string }>
}

export function ImportAccountSection({ state, dispatch, accounts }: ImportAccountSectionProps) {
  const accountOptions = useMemo(
    () => accounts.map((a) => ({ value: a.id, label: a.name })),
    [accounts],
  )

  return (
    <div className="bg-white border border-border rounded-xl px-5 py-5 space-y-4">
      <p className={labelClass}>Link Account</p>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="radio"
            name="clientMode"
            checked={state.clientMode === 'new'}
            onChange={() => dispatch({ type: 'SET_CLIENT_MODE', payload: 'new' })}
            className="accent-ink"
          />
          <span className="text-sm text-ink">Create new</span>
        </label>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="radio"
            name="clientMode"
            checked={state.clientMode === 'existing'}
            onChange={() => dispatch({ type: 'SET_CLIENT_MODE', payload: 'existing' })}
            className="accent-ink"
          />
          <span className="text-sm text-ink">Link existing</span>
        </label>
      </div>

      {state.clientMode === 'new' ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Name</label>
            <input
              type="text"
              value={state.newClientName}
              onChange={(e) =>
                dispatch({
                  type: 'SET_CLIENT_FIELD',
                  field: 'newClientName',
                  value: e.target.value,
                })
              }
              className={inputClass}
              placeholder="Account name"
            />
          </div>
          <div>
            <label className={labelClass}>Country</label>
            <input
              type="text"
              list="country-list"
              value={state.newClientCountry}
              onChange={(e) =>
                dispatch({
                  type: 'SET_CLIENT_FIELD',
                  field: 'newClientCountry',
                  value: e.target.value,
                })
              }
              className={inputClass}
              placeholder="Search country..."
            />
            <datalist id="country-list">
              {COUNTRIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div className="col-span-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={state.createProject}
                onChange={(e) => {
                  dispatch({
                    type: 'SET_CLIENT_FIELD',
                    field: 'createProject',
                    value: e.target.checked,
                  })
                  if (e.target.checked && !state.newProjectName)
                    dispatch({
                      type: 'SET_CLIENT_FIELD',
                      field: 'newProjectName',
                      value:
                        state.detectedGig?.title ||
                        (state.platform === 'WHATSAPP'
                          ? 'WhatsApp import'
                          : `Fiverr - ${state.accountHandle}`),
                    })
                  if (!e.target.checked)
                    dispatch({ type: 'SET_CLIENT_FIELD', field: 'newProjectName', value: '' })
                }}
                className="rounded border-border text-ink focus:ring-ink/20"
              />
              <span className="text-sm text-ink font-medium">Create a project</span>
            </label>
            {state.createProject && (
              <input
                type="text"
                value={state.newProjectName}
                onChange={(e) =>
                  dispatch({
                    type: 'SET_CLIENT_FIELD',
                    field: 'newProjectName',
                    value: e.target.value,
                  })
                }
                className={`${inputClass} mt-2`}
                placeholder="Project name"
              />
            )}
          </div>
        </div>
      ) : (
        <div>
          <label className={labelClass}>Select Account</label>
          <CreatableSelect
            options={accountOptions}
            value={state.existingClientId}
            onChange={(val) =>
              dispatch({
                type: 'SET_CLIENT_FIELD',
                field: 'existingClientId',
                value: val,
              })
            }
            placeholder="Choose an account..."
          />
        </div>
      )}
    </div>
  )
}
