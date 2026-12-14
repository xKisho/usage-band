// One rate-limit window, as the engine reports it.
export type Window = { kind: string; percentUsed: number; resetsAt?: string }

// What the band draws.
export type Reading = {
  model: string
  windows: Window[]
  isDemo: boolean
  // True once a turn has ended in this session.
  hasReplied: boolean
  // When the figures were taken, in ms, while they come from the state file another session wrote; null for live ones.
  since: number | null
}

// What the guard remembers of one window, so each threshold speaks once per window.
export type GuardMark = {
  resetsAt: string | null
  // 0 below the warning threshold, 1 past it, 2 past the stop one: the highest already announced.
  level: number
  hasForecast: boolean
  // The first reading of this window, the base of the forecast.
  baseAt: number
  basePercent: number
}

// The request in progress, for the estimate: where each window stood when it began.
export type RequestStart = {
  turnId: string
  at: number
  percents: Record<string, number>
  resets: Record<string, string | null>
  // Where each window stood at the last progress note, so a note goes out every few points.
  noted: Record<string, number>
  // Set when the request ended. Its cost is counted at the next request, since the last figures of a
  // request may arrive after it ends.
  ms?: number
}

// One finished request: the points it took from each window, and how long it ran.
export type RequestCost = { cost: Record<string, number>; ms: number }

export type Ledger = { start: RequestStart | null; history: RequestCost[] }

declare module 'claude-code' {
  interface PluginState {
    'usage-band': { reading: Reading | null; guard: Record<string, GuardMark>; ledger: Ledger }
  }
}
