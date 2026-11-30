const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const config = {
  supabaseUrl: url?.trim() || '',
  supabaseAnonKey: anonKey?.trim() || '',
  /** demo mode = no Supabase configured → local backend synced across tabs */
  demo: !(url?.trim() && anonKey?.trim()),
  demoGroupCode: (import.meta.env.VITE_DEMO_GROUP_CODE as string | undefined) || 'gluehwein',
  /** location throttling */
  locationMinIntervalMs: 15_000,
  locationMinDistanceM: 20,
  /** markers older than this fade out */
  staleAfterMs: 10 * 60_000,
  treatGoal: 4,
}
