import { useCanManage } from '@/shared/lib/access'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useDocsList, useDoc, useCreateDoc, useUpdateDoc, useDeleteDoc } from './use-docs'
import { useDocTags } from './use-doc-tags'
import { useDocImageUpload } from './use-doc-image-upload'
import { useDocumentCollaboration } from '../collaboration/use-document-collaboration'
import { documentCollaboratorColor } from '../collaboration/document-collaboration-utils'
import { bodySaveData, titleSaveData } from './document-editor-save'
import { useDocumentTiptapEditor } from './use-document-tiptap-editor'
import { canEditDocument } from './document-permission'

interface UseDocEditorOptions {
  initialDocId?: string | null
  entityFilter?: Record<string, string>
}

export function useDocEditor({ initialDocId, entityFilter }: UseDocEditorOptions) {
  const mayEditDocs = useCanManage('docs')
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const [selectedDocId, setSelectedDocId] = useState<string | null>(initialDocId ?? null)
  const [localTitle, setLocalTitle] = useState('')
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [showSharePopover, setShowSharePopover] = useState(false)
  const [showTagManager, setShowTagManager] = useState(false)
  const [historyDocId, setHistoryDocId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [activeTagId, setActiveTagId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const collaboration = useDocumentCollaboration(selectedDocId)

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const titleSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingContentRef = useRef<string | null>(null)
  const pendingTitleRef = useRef(false)
  const selectedDocIdRef = useRef<string | null>(null)
  const localTitleRef = useRef('')
  const canEditRef = useRef(false)

  selectedDocIdRef.current = selectedDocId
  localTitleRef.current = localTitle

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      if (titleSaveTimerRef.current) clearTimeout(titleSaveTimerRef.current)
    }
  }, [])

  const entityProjectId = entityFilter?.projectId
  const entityAccountId = entityFilter?.accountId
  const entityDeliverableId = entityFilter?.deliverableId

  const filterParams = useCallback((): Record<string, string | boolean | undefined> => {
    const params: Record<string, string | boolean | undefined> = {}
    if (entityProjectId) params.projectId = entityProjectId
    if (entityAccountId) params.accountId = entityAccountId
    if (entityDeliverableId) params.deliverableId = entityDeliverableId
    if (activeTagId) params.tagId = activeTagId
    if (searchQuery.trim()) params.search = searchQuery.trim()
    return params
  }, [entityProjectId, entityAccountId, entityDeliverableId, activeTagId, searchQuery])

  const { data: docs = [], isLoading: docsLoading } = useDocsList(filterParams())
  const { data: selectedDocData } = useDoc(selectedDocId)
  const { data: tags = [] } = useDocTags({ enabled: user?.role !== 'CLIENT' })

  const createDoc = useCreateDoc()
  const updateDoc = useUpdateDoc()
  const deleteDoc = useDeleteDoc()

  const canEdit = canEditDocument(selectedDocData, user) && mayEditDocs

  canEditRef.current = canEdit

  const uploadAndInsertImages = useDocImageUpload(selectedDocIdRef)

  const updateDocMutate = updateDoc.mutate
  const triggerSave = useCallback(
    (data: Record<string, unknown>) => {
      const docId = selectedDocIdRef.current
      if (!docId || !canEditRef.current) return
      setSaveStatus('saving')
      updateDocMutate(
        { docId, data },
        {
          onSuccess: () => setSaveStatus('saved'),
          onError: () => {
            setSaveStatus('unsaved')
            toast.error('Failed to save')
          },
        },
      )
    },
    [updateDocMutate],
  )

  function handleBodyChange(html: string) {
    const data = bodySaveData(html, collaboration.enabled)
    if (!data || !canEditRef.current) return
    pendingContentRef.current = html
    setSaveStatus('unsaved')
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      if (selectedDocIdRef.current) triggerSave(data)
    }, 2000)
  }

  const editorCollaboration = useMemo(() => {
    if (!collaboration.document || !collaboration.provider || !user) return null
    return {
      document: collaboration.document,
      provider: collaboration.provider,
      user: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`.trim(),
        avatarUrl: user.avatarUrl,
        color: documentCollaboratorColor(user.id),
      },
    }
  }, [collaboration.document, collaboration.provider, user])

  const editor = useDocumentTiptapEditor({
    content: selectedDocData?.content ?? '',
    editable: canEdit && (!collaboration.enabled || collaboration.status === 'live'),
    collaborationEnabled: collaboration.enabled,
    collaboration: editorCollaboration,
    onBodyChange: handleBodyChange,
    onBodyActiveChange: collaboration.setBodyActive,
    uploadImages: uploadAndInsertImages,
  })

  useEffect(() => {
    if (docs.length > 0 && !selectedDocId) setSelectedDocId(docs[0].id)
  }, [docs, selectedDocId])

  const selectedDocDataRef = useRef(selectedDocData)
  selectedDocDataRef.current = selectedDocData
  const collaborationEnabledRef = useRef(collaboration.enabled)
  collaborationEnabledRef.current = collaboration.enabled
  const loadedDocId = selectedDocData?.id

  // Runs only when the loaded doc changes: re-running on refetch would overwrite text typed during a save.
  useEffect(() => {
    const doc = selectedDocDataRef.current
    if (!doc) return
    setLocalTitle(doc.title)
    pendingContentRef.current = null
    if (!collaborationEnabledRef.current && editor && editor.getHTML() !== doc.content) {
      editor.commands.setContent(doc.content || '')
    }
    setSaveStatus('saved')
  }, [loadedDocId, editor])

  useEffect(() => {
    if (!selectedDocData || !canEdit) return
    if (localTitle === selectedDocData.title) {
      pendingTitleRef.current = false
      return
    }
    pendingTitleRef.current = true
    setSaveStatus('unsaved')
    titleSaveTimerRef.current = setTimeout(() => {
      triggerSave(titleSaveData(localTitle))
      pendingTitleRef.current = false
      titleSaveTimerRef.current = null
    }, 2000)
    return () => {
      if (titleSaveTimerRef.current) clearTimeout(titleSaveTimerRef.current)
    }
  }, [localTitle, selectedDocData, canEdit, triggerSave])

  function flushPendingSave() {
    if (titleSaveTimerRef.current) {
      clearTimeout(titleSaveTimerRef.current)
      titleSaveTimerRef.current = null
    }
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    if (pendingContentRef.current && !collaboration.enabled) {
      const data = bodySaveData(pendingContentRef.current, false)
      if (data) triggerSave(data)
      pendingContentRef.current = null
    } else if (pendingTitleRef.current) {
      triggerSave(titleSaveData(localTitleRef.current))
    }
    pendingTitleRef.current = false
  }

  function handleSelectDoc(id: string, onAfterSelect?: () => void) {
    flushPendingSave()
    setSelectedDocId(id)
    setShowSharePopover(false)
    setShowTagManager(false)
    onAfterSelect?.()
  }

  function handleCreateDoc(extraFields?: Record<string, string>) {
    createDoc.mutate(
      { title: 'Untitled Doc', content: '', ...extraFields },
      {
        onSuccess: (data) => {
          const newDoc = data as { id: string }
          if (newDoc?.id) {
            flushPendingSave()
            setSelectedDocId(newDoc.id)
          }
        },
      },
    )
  }

  function handleAddSubPage(parentIdArg?: string) {
    const parentId = parentIdArg ?? selectedDocId
    if (!parentId) return
    createDoc.mutate(
      { title: 'Untitled', parentId },
      {
        onSuccess: (newDoc) => {
          flushPendingSave()
          setSelectedDocId(newDoc.id)
          queryClient.invalidateQueries({ queryKey: ['docs', parentId, 'children'] })
        },
      },
    )
  }

  function handleDeleteDoc(id: string) {
    if (id === selectedDocId && saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
      pendingContentRef.current = null
    }
    deleteDoc.mutate(id, {
      onSuccess: () => {
        if (selectedDocId === id) {
          setSelectedDocId(null)
          if (!collaboration.enabled) editor?.commands.setContent('')
        }
      },
    })
  }

  function handlePin(id: string, isPinned: boolean) {
    updateDoc.mutate({ docId: id, data: { isPinned } })
  }

  function handleShareDoc(id: string) {
    flushPendingSave()
    setSelectedDocId(id)
    setShowSharePopover(true)
  }

  function handleOpenHistory(id: string) {
    flushPendingSave()
    setSelectedDocId(id)
    setShowSharePopover(false)
    setShowTagManager(false)
    setHistoryDocId(id)
  }

  function handleCopy() {
    if (!editor) return
    navigator.clipboard.writeText(editor.getText()).then(() => {
      setCopied(true)
      toast.success('Copied to clipboard')
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return {
    selectedDocId,
    setSelectedDocId,
    localTitle,
    setLocalTitle,
    saveStatus,
    editor,
    copied,
    showSharePopover,
    setShowSharePopover,
    showTagManager,
    setShowTagManager,
    historyDocId,
    setHistoryDocId,
    canEdit,
    docs,
    docsLoading,
    selectedDocData,
    tags,
    activeTagId,
    setActiveTagId,
    searchQuery,
    setSearchQuery,
    createDoc,
    updateDoc,
    deleteDoc,
    handleSelectDoc,
    handleCreateDoc,
    handleAddSubPage,
    handleDeleteDoc,
    handlePin,
    handleShareDoc,
    handleOpenHistory,
    handleCopy,
    collaboration,
  }
}
