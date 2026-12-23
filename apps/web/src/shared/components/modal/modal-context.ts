import { createContext } from 'react'
import type { ModalScope } from './modal-layer'

export const ModalScopeContext = createContext<ModalScope | null>(null)
