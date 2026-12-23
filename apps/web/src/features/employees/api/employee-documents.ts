import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export type EmployeeDocumentKind = 'CNIC_FRONT' | 'CNIC_BACK' | 'ATTACHMENT'
export type EmployeeDocument = {
  id: string
  kind: EmployeeDocumentKind
  name: string
  mimeType: string
  byteSize: number
  uploadedAt: string
}

const documentsKey = (employeeId: string) => ['employees', employeeId, 'documents'] as const
const documentsPath = (employeeId: string) => `/employees/${employeeId}/documents`

export function useEmployeeDocuments(employeeId: string) {
  return useQuery<EmployeeDocument[]>({
    queryKey: documentsKey(employeeId),
    queryFn: async () => (await api.get(documentsPath(employeeId))).data.data,
  })
}

export function useUploadEmployeeDocument(employeeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, file }: { kind: EmployeeDocumentKind; file: File }) => {
      const form = new FormData()
      form.set('kind', kind)
      form.set('file', file)
      return api.post(documentsPath(employeeId), form)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: documentsKey(employeeId) }),
  })
}

export async function readEmployeeDocument(employeeId: string, documentId: string): Promise<Blob> {
  const { data } = await api.get<Blob>(`${documentsPath(employeeId)}/${documentId}/content`, {
    responseType: 'blob',
  })
  return data
}
