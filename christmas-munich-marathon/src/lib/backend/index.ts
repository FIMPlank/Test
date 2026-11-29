import { config } from '../../config'
import type { Backend } from './types'
import { createLocalBackend } from './local'
import { createSupabaseBackend } from './supabase'

export const backend: Backend = config.demo ? createLocalBackend() : createSupabaseBackend()
export * from './types'
