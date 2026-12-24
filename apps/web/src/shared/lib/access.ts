import { useCallback, useEffect, useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import {
  CUSTOM_ROLE_BASE,
  MODULES,
  canOpenPath,
  grantedModule,
  modulesForPath,
  type AuthUser,
  type ModuleAccess,
  type ModuleKey,
  type TeamRole,
} from '@agencyos/types'
import { api } from './api'
import { useAuthStore } from './auth'

/** Own attendance actions are also open to whoever manages the team's. */
const ALSO_SATISFIED_BY: Partial<Record<ModuleKey, ModuleKey[]>> = {
  attendance: ['teamAttendance'],
}

/**
 * The one answer to "may this account change things here". `modules` names the owners of a control;
 * without any, the module of the open page decides. Always true for built-in roles.
 */
export function mayManage(access: ModuleAccess | undefined, modules: string, pathname: string) {
  if (!access) return true
  const named = modules.split(' ').filter(Boolean) as ModuleKey[]
  if (named.length > 0) {
    return named
      .flatMap((key) => [key, ...(ALSO_SATISFIED_BY[key] ?? [])])
      .some((key) => access[key] === 'MANAGE')
  }
  const page = grantedModule(access, modulesForPath(pathname))
  return !page || access[page] === 'MANAGE'
}

export function useCanManage(modules: ModuleKey | '' = ''): boolean {
  const access = useAuthStore((s) => s.user?.accessRole?.modules)
  // Read from the window, so shared controls also work outside a router.
  return mayManage(access, modules, window.location.pathname)
}

const HIDDEN = 'data-manage-hidden'

/**
 * Applies `mayManage` to every control marked in the markup: `data-manage="<module>"` is hidden and
 * `data-manage-value="<module>"` stays readable but cannot be used. Nothing runs for built-in roles.
 */
export function useViewOnlyControls() {
  const { pathname } = useLocation()
  const access = useAuthStore((s) => s.user?.accessRole?.modules)

  useLayoutEffect(() => {
    if (!access) return
    const apply = () => {
      document.querySelectorAll<HTMLElement>('[data-manage]').forEach((element) => {
        element.toggleAttribute(HIDDEN, !mayManage(access, element.dataset.manage!, pathname))
      })
      document.querySelectorAll<HTMLElement>('[data-manage-value]').forEach((element) => {
        element.inert = !mayManage(access, element.dataset.manageValue!, pathname)
      })
    }
    apply()
    const observer = new MutationObserver(apply)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      document.querySelectorAll<HTMLElement>(`[${HIDDEN}]`).forEach((element) => {
        element.removeAttribute(HIDDEN)
      })
      document.querySelectorAll<HTMLElement>('[data-manage-value]').forEach((element) => {
        element.inert = false
      })
    }
  }, [access, pathname])
}

/** Outside React: false only when a custom role cannot open this path. */
export function customRoleAllows(path: string): boolean {
  const access = useAuthStore.getState().user?.accessRole?.modules
  return !access || canOpenPath(access, path)
}

/**
 * Whether a destination shows in the navigation: by module for a custom role, by the item's own
 * role list for a built-in one.
 */
export function useCanSee() {
  const role = useAuthStore((s) => s.user?.role)
  const accessRole = useAuthStore((s) => s.user?.accessRole)
  return useCallback(
    (item: { path: string; roles?: readonly string[] }) => {
      if (accessRole) return canOpenPath(accessRole.modules, item.path)
      return !item.roles || (!!role && item.roles.includes(role))
    },
    [role, accessRole],
  )
}

/**
 * Keeps the signed-in account current. A custom-role account takes, on each page, the built-in role
 * its module acts as, so screens offer what the server will allow there.
 */
export function useAccessSync() {
  const { pathname } = useLocation()
  const user = useAuthStore((s) => s.user)
  const signedIn = !!user

  useEffect(() => {
    if (!signedIn) return
    let cancelled = false
    api
      .get<{ user: AuthUser }>('/auth/me')
      .then(({ data }) => {
        const current = useAuthStore.getState()
        if (!cancelled && current.user && data?.user) current.setUser(data.user)
      })
      // The stored account stays in use until the next load.
      .catch((error: unknown) => console.warn('could not refresh the account', error))
    return () => {
      cancelled = true
    }
  }, [signedIn])

  useLayoutEffect(() => {
    if (!user?.accessRole) return
    const key = grantedModule(user.accessRole.modules, modulesForPath(pathname))
    const role = (key ? MODULES[key].actsAs : CUSTOM_ROLE_BASE) as TeamRole
    if (role !== user.role) useAuthStore.getState().setUser({ ...user, role, accountId: null })
  }, [user, pathname])
}
