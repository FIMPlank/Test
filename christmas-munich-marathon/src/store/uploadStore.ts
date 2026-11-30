import { create } from 'zustand'

export type UploadStatus = 'queued' | 'uploading' | 'failed'
export interface UploadItemState {
  id: string
  status: UploadStatus
  attempts: number
  nextAttemptAt: number
  error: string | null
}

interface UploadStore {
  items: UploadItemState[]
  /** set by the queue worker */
  _kick: () => void
  setItems(items: UploadItemState[]): void
  retryNow(): void
}

export const useUploads = create<UploadStore>((set, get) => ({
  items: [],
  _kick: () => {},
  setItems(items) {
    set({ items })
  },
  retryNow() {
    get()._kick()
  },
}))
