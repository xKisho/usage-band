// usage-band: the account's usage limits in a row above the prompt.
//
// Terminal:              [LABEL] Model  5h ▰▰▰▰▰▰▰▱▱▱  74% ↻ 18:00  7d ▰▰▰▰▱▱▱▱▱▱  41%
// Desktop, VS Code, web: 5h ▰▰▰▰▰▰▰▱▱▱  74% ↻ 18:00  7d ▰▰▰▰▱▱▱▱▱▱  41%
//
// Those surfaces already show the model and the account, so the band keeps to the limits there.
// The figures come from the engine ($.session.usage() and the session.measure event), the same ones
// the status line gets; they arrive with each reply, so the row waits for the first one.
//
// An account is told apart by its configuration folder (CLAUDE_CONFIG_DIR) or by environment variables:
// Claude Code does not tell a mod which account is signed in.
//
// The guard (off unless asked for) speaks once per threshold and window: a toast for the person and, with
// "instruct", a short note for Claude, under a fixed line of the system prompt that says what the notes mean.
// It is an instruction, not a block; the one hard stop is the optional confirmation before an agent starts.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, PluginOptions, Register } from 'claude-code'

import type { GuardMark, Ledger, Reading, RequestCost, Window } from '../types'

const reading = atom({ plugin: 'usage-band', key: 'reading' } as const, null)
const guardMarks = atom({ plugin: 'usage-band', key: 'guard' } as const, {})
const ledger = atom({ plugin: 'usage-band', key: 'ledger' } as const, { start: null, history: [] } as Ledger)

type Source = 'options' | 'environment' | 'auto' | 'none'
type GuardMode = 'off' | 'notify' | 'instruct'
type AgentGate = 'off' | 'warn' | 'stop'

type Settings = {
  language: 'en' | 'it'
  label: string
  labelColor: string
  hasColors: boolean
  showModel: boolean
  warnAt: number
  alertAt: number
  guard: GuardMode
  guardWarnAt: number
  guardStopAt: number
  guardWarnText: string
  guardStopText: string
  guardAgents: AgentGate
  isEstimating: boolean
  estimateAskAt: number
  // As written: may hold ~ and {account}. Resolved into statePath when the session starts.
  stateFile: string
  isDemo: boolean
  configDir: string
  account: string
  labelSource: Source
  statePath: string
  stateSource: Source
}

const TEXTS = {
  en: {
    names: { five_hour: '5h', seven_day: '7d', spend_limit: 'spend' },
    waiting: 'limits: waiting for the first reply',
    waitingNew: 'limits: waiting for new figures',
    demo: 'demo',
    locale: 'en-GB',
    command: 'Show which account folder, label and state file this session uses; "setup" asks and sets the main options',
    folder: 'Configuration folder',
    account: 'account',
    noAccount: 'the default one',
    label: 'Label',
    stateFile: 'State file',
    off: 'off',
    noLabel: 'none',
    colors: 'Colors',
    colorsOn: 'on',
    colorsOff: 'off',
    lastWritten: 'written by this session at',
    notYet: 'not written by this session yet',
    figures: 'Latest figures',
    none: 'none yet',
    sources: { options: 'from the options', environment: 'from the environment', auto: 'from the folder name', none: '' },
    demoOn: 'Demo figures are on: the band shows made-up numbers and writes no file.',
    ago: (n: string) => `${n} ago`,
    guard: 'Guard',
    agents: 'agents',
    windows: { five_hour: '5-hour', seven_day: '7-day', spend_limit: 'spend' },
    guardPrompt:
      'usage-band watches the usage limits of this account. When one crosses a threshold it adds a short note. ' +
      'From the warning threshold, keep plans short and ask before long work or before starting agents. From the stop ' +
      'threshold, only finish the step in progress and leave notes to pick it up again. Follow those notes.',
    warnNote: 'The {window} limit is at {percent}%: from now on keep plans short, and ask before long work or before starting agents.',
    stopNote: 'The {window} limit is at {percent}%: only finish the step in progress and leave notes to pick it up again; start nothing new.',
    resetSoonNote: 'The {window} limit is at {percent}%, but it resets at {reset} (in {minutes} min): suggest a pause until then instead of wrapping up.',
    forecastNote: 'At the current pace the {window} limit (now {percent}%) reaches 100% before it resets at {reset}: suggest a shorter plan.',
    dataAge: ' (figures from {age} ago)',
    agentAsk: 'The {window} limit is at {percent}%. Start the agent anyway?',
    agentYes: 'Start it',
    agentNo: 'Do not start',
    agentDenied: 'usage-band did not start the agent: the {window} limit is at {percent}%. Ask the person how to go on.',
    estimatePrompt:
      'usage-band also sends the usage figures of this account with each request: how much of each limit is left, ' +
      'when it resets, and what recent requests took in points and minutes; during long work it sends updates. Before ' +
      'work with several steps, or work you do on your own (several tasks, agents, long research), estimate from those ' +
      'figures its cost in points of each limit and its duration, and say it in one line. If the estimate is above the ' +
      'threshold ({askAt}% of what is left of a limit), or the work would not fit before the reset, {over} When the person sets a budget (for example "stay under 30% ' +
      'of the weekly limit"), plan within it, follow the updates, and stop with notes before going past it.',
    estimateAsk: 'ask before starting and suggest what fits, such as the first tasks only.',
    estimateAlone: 'nobody can answer in this run: do what fits, and say what you left out and why.',
    budgetNote: 'usage-band, limits now: {windows}. {history}',
    budgetWindow: '{window} {percent}% used, {left}% left',
    budgetReset: ', resets {when} (in {wait})',
    resetAt: 'at {time}',
    resetOn: 'on {day} at {time}',
    historyNone: 'No request of this session measured yet.',
    history: 'Last {count} requests of this session: {costs}; {minutes} each.',
    historyOne: 'Last request of this session: {costs}; {minutes}.',
    historyCost: '{window} +{min} to +{max} points (average {avg})',
    historyCostSame: '{window} +{max} points',
    historyMinutes: '{min} to {max} min',
    historyMinutesSame: '{max} min',
    progressNote: 'usage-band, this request so far ({minutes} min): {windows}.',
    progressWindow: '{window} {percent}% (+{rise} since it began)',
    estimate: 'Estimate',
    estimateOn: 'on, threshold {askAt}% of what is left',
    setup: {
      label: 'What tag should the band show first, in the terminal?',
      labelNone: 'None',
      labelAuto: 'From the folder name',
      state: 'Keep a state file with the latest figures, for scripts and agents?',
      stateOff: 'No file',
      guard: 'Should the band speak up when a limit crosses {warn}% and {stop}%?',
      guardOff: 'No warnings',
      guardNotify: 'A toast for me',
      guardInstruct: 'A toast, and a note for Claude',
      agents: 'Ask before an agent starts while a limit is high?',
      agentsOff: 'Never',
      agentsWarn: 'Warning threshold ({warn}%)',
      agentsStop: 'Stop threshold ({stop}%)',
      estimate: 'Should Claude estimate larger work before starting, from what your recent requests took?',
      estimateYes: 'Yes, estimate (recommended)',
      estimateNo: 'No estimates',
      fields: {
        language: 'Language',
        label: 'Account tag',
        stateFile: 'State file',
        guard: 'Guard',
        guardAgents: 'Ask before agents',
        estimate: 'Estimate before large work',
      },
      done: 'usage-band is set up:',
      refused: 'not changed: {reason}',
      notFullPath: 'not a full path',
      cancelled: 'Setup stopped: nothing was changed.',
      noOne: 'Setup asks questions, so it needs an interactive session. Use /config, or claude plugin configure.',
      more: 'Colors, thresholds and the guard\'s texts are in /config. Type /usage-band to see what this session uses.',
    },
  },
  it: {
    names: { five_hour: '5h', seven_day: '7g', spend_limit: 'spesa' },
    waiting: 'limiti: in attesa della prima risposta',
    waitingNew: 'limiti: in attesa di dati nuovi',
    demo: 'prova',
    locale: 'it-IT',
    command: 'Mostra cartella dell\'account, etichetta e file di stato di questa sessione; "setup" chiede e imposta le opzioni principali',
    folder: 'Cartella di configurazione',
    account: 'account',
    noAccount: 'quello predefinito',
    label: 'Etichetta',
    stateFile: 'File di stato',
    off: 'spento',
    noLabel: 'nessuna',
    colors: 'Colori',
    colorsOn: 'accesi',
    colorsOff: 'spenti',
    lastWritten: 'scritto da questa sessione alle',
    notYet: 'non ancora scritto da questa sessione',
    figures: 'Ultimi dati',
    none: 'ancora nessuno',
    sources: { options: 'dalle opzioni', environment: 'dall\'ambiente', auto: 'dal nome della cartella', none: '' },
    demoOn: 'Dati di prova attivi: la riga mostra numeri finti e non scrive nessun file.',
    ago: (n: string) => `${n} fa`,
    guard: 'Guardia',
    agents: 'agenti',
    windows: { five_hour: '5 ore', seven_day: '7 giorni', spend_limit: 'di spesa' },
    guardPrompt:
      'usage-band controlla i limiti d\'uso di questo account. Quando uno supera una soglia aggiunge una breve nota. ' +
      'Dalla soglia di avviso tieni i piani corti e chiedi prima di lavori lunghi o di avviare agenti. Dalla soglia di ' +
      'stop chiudi solo il passo in corso e lascia appunti per ripartire. Segui quelle note.',
    warnNote: 'Limite {window} al {percent}%: da ora piani più corti; chiedi prima di lavori lunghi o di avviare agenti.',
    stopNote: 'Limite {window} al {percent}%: chiudi solo il passo in corso e lascia appunti per ripartire; niente lavori nuovi.',
    resetSoonNote: 'Limite {window} al {percent}%, ma si azzera alle {reset} (tra {minutes} min): proponi una pausa fino ad allora invece di chiudere.',
    forecastNote: 'Al ritmo attuale il limite {window} (ora al {percent}%) arriva al 100% prima del reset delle {reset}: proponi un piano più corto.',
    dataAge: ' (dato di {age} fa)',
    agentAsk: 'Limite {window} al {percent}%. Avvio comunque l\'agente?',
    agentYes: 'Avvia',
    agentNo: 'Non avviare',
    agentDenied: 'usage-band non ha avviato l\'agente: limite {window} al {percent}%. Chiedi alla persona come proseguire.',
    estimatePrompt:
      'usage-band invia anche, a ogni richiesta, i dati d\'uso di questo account: quanto resta di ogni limite, quando ' +
      'si azzera e quanto sono costate le ultime richieste in punti e minuti; durante i lavori lunghi invia ' +
      'aggiornamenti. Prima di un lavoro in più passi o da fare in autonomia (più task, agenti, ricerche lunghe), stima ' +
      'da quei dati il costo in punti di ogni limite e la durata, e dillo in una riga. Se la stima supera la soglia ' +
      '({askAt}% di quanto resta di un limite), o il lavoro non ci sta prima del reset, {over} Quando la persona dà un budget (per esempio «resta sotto il ' +
      '30% del limite settimanale»), pianifica per starci, segui gli aggiornamenti e fermati con degli appunti prima ' +
      'di superarlo.',
    estimateAsk: 'chiedi prima di partire e proponi cosa ci sta, per esempio solo i primi task.',
    estimateAlone: 'in questa esecuzione nessuno può rispondere: fai quello che ci sta e di\' cosa hai lasciato fuori e perché.',
    budgetNote: 'usage-band, limiti adesso: {windows}. {history}',
    budgetWindow: '{window}: usato {percent}%, resta {left}%',
    budgetReset: ', si azzera {when} (tra {wait})',
    resetAt: 'alle {time}',
    resetOn: '{day} alle {time}',
    historyNone: 'Nessuna richiesta di questa sessione misurata finora.',
    history: 'Ultime {count} richieste di questa sessione: {costs}; {minutes} ciascuna.',
    historyOne: 'Ultima richiesta di questa sessione: {costs}; {minutes}.',
    historyCost: '{window} da +{min} a +{max} punti (media {avg})',
    historyCostSame: '{window} +{max} punti',
    historyMinutes: 'da {min} a {max} min',
    historyMinutesSame: '{max} min',
    progressNote: 'usage-band, questa richiesta finora ({minutes} min): {windows}.',
    progressWindow: '{window} {percent}% (+{rise} dall\'inizio)',
    estimate: 'Stima',
    estimateOn: 'accesa, soglia {askAt}% del residuo',
    setup: {
      label: 'Quale etichetta mostra la riga per prima, nel terminale?',
      labelNone: 'Nessuna',
      labelAuto: 'Dal nome della cartella',
      state: 'Tenere un file di stato con gli ultimi dati, per script e agenti?',
      stateOff: 'Nessun file',
      guard: 'La riga deve avvisare quando un limite supera una soglia ({warn}% e {stop}%)?',
      guardOff: 'Nessun avviso',
      guardNotify: 'Un avviso per me',
      guardInstruct: 'Un avviso e una nota per Claude',
      agents: 'Chiedere prima di avviare un agente quando un limite è alto?',
      agentsOff: 'Mai',
      agentsWarn: 'Soglia di avviso ({warn}%)',
      agentsStop: 'Soglia di stop ({stop}%)',
      estimate: 'Claude deve stimare i lavori più grossi prima di partire, in base al costo delle tue ultime richieste?',
      estimateYes: 'Sì, stima (consigliato)',
      estimateNo: 'Nessuna stima',
      fields: {
        language: 'Lingua',
        label: 'Etichetta',
        stateFile: 'File di stato',
        guard: 'Guardia',
        guardAgents: 'Conferma prima degli agenti',
        estimate: 'Stima prima dei lavori grossi',
      },
      done: 'usage-band è configurato:',
      refused: 'non cambiato: {reason}',
      notFullPath: 'non è un percorso completo',
      cancelled: 'Configurazione interrotta: non è cambiato niente.',
      noOne: 'La configurazione fa domande, quindi serve una sessione interattiva. Usa /config o claude plugin configure.',
      more: 'Colori, soglie e testi della guardia sono in /config. Scrivi /usage-band per vedere cosa usa questa sessione.',
    },
  },
} as const

// The forecast needs this much time and this rise since the window's first reading, and looks only at a
// reset this close: over a 7-day window a pace measured in minutes says nothing.
// Just after a reset a few minutes of work look like a steep pace, hence the time and the floor.
const FORECAST_MIN_MS = 30 * 60_000
const FORECAST_MIN_RISE = 3
const FORECAST_MIN_PERCENT = 25
const FORECAST_HORIZON_MS = 5 * 3_600_000
// Past the stop threshold, a reset this close turns "wrap up" into "pause".
const RESET_SOON_MS = 30 * 60_000
// The state file stands in before the first reply only while it is younger than this.
const STATE_FILE_MAX_AGE_MS = 7 * 24 * 3_600_000

const SEGMENTS = 10
const ORDER = ['five_hour', 'seven_day', 'spend_limit']
const COLORS = ['cyan', 'blue', 'green', 'magenta', 'yellow', 'red', 'gray']
const DARK_BACKGROUNDS = ['blue', 'magenta', 'red']

function settingsFrom(options: PluginOptions): Settings {
  const text = (v: unknown, d: string) => (typeof v === 'string' ? v : d)
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d)
  const guardStopAt = num(options.guardStopAt, 85)
  return {
    language: options.language === 'it' ? 'it' : 'en',
    label: text(options.label, '').trim(),
    labelColor: text(options.labelColor, 'cyan'),
    hasColors: options.colors !== false,
    showModel: options.showModel !== false,
    warnAt: num(options.warnAt, 70),
    alertAt: num(options.alertAt, 85),
    guard: options.guard === 'notify' || options.guard === 'instruct' ? options.guard : 'off',
    // A warning set above the stop would drop back under it at every reading and speak each time.
    guardWarnAt: Math.min(num(options.guardWarnAt, 70), guardStopAt),
    guardStopAt,
    guardWarnText: text(options.guardWarnText, '').trim(),
    guardStopText: text(options.guardStopText, '').trim(),
    guardAgents: options.guardAgents === 'warn' || options.guardAgents === 'stop' ? options.guardAgents : 'off',
    isEstimating: options.estimate === true,
    estimateAskAt: num(options.estimateAskAt, 20),
    stateFile: text(options.stateFile, '').trim(),
    isDemo: options.demo === true,
    configDir: '',
    account: '',
    labelSource: 'none',
    statePath: '',
    stateSource: 'none',
  }
}

function isFullPath(path: string) {
  return /^([\\/]|[A-Za-z]:[\\/])/.test(path)
}

// ".claude-work" → "work", ".claude_studio" → "studio", ".claude" → "" (the default folder),
// "work-profile" → "work-profile".
function accountFromFolder(configDir: string) {
  const name = configDir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? ''
  if (/^\.?claude$/i.test(name)) return ''
  const m = /^\.?claude[-_.]+(.+)$/i.exec(name)
  return (m ? (m[1] ?? '') : name.replace(/^\./, '')).trim()
}

// What the session runs with: environment variables win over the options (for accounts that share one
// settings.json), "auto" takes the label from the folder name, and {account} in the state file's path
// becomes the account's name, or "default" for the default folder.
async function resolveSettings($: EngineInterface, base: Settings): Promise<Settings> {
  const home = await homeDir($)
  const configDir = ((await $.env.get('CLAUDE_CONFIG_DIR')) || `${home}/.claude`).replace(/\\/g, '/')
  const account = accountFromFolder(configDir)

  const envLabel = await $.env.get('USAGE_BAND_LABEL')
  const envColor = await $.env.get('USAGE_BAND_LABEL_COLOR')
  const envState = await $.env.get('USAGE_BAND_STATE_FILE')

  const rawLabel = (envLabel ?? base.label).trim()
  const isAuto = rawLabel.toLowerCase() === 'auto'
  const label = isAuto ? account.toUpperCase() : rawLabel
  const labelSource: Source = label === '' ? 'none' : isAuto ? 'auto' : envLabel !== undefined ? 'environment' : 'options'

  const stateFile = (envState ?? base.stateFile).trim()
  const expanded = stateFile.replace(/\{account\}/g, account.toLowerCase() || 'default').replace(/^~(?=$|[\\/])/, home)
  // A relative path goes under the home folder: the engine would write it into each session's working folder.
  const statePath = expanded === '' || isFullPath(expanded) || home === '' ? expanded : `${home}/${expanded}`
  const stateSource: Source = stateFile === '' ? 'none' : envState !== undefined ? 'environment' : 'options'

  return {
    ...base,
    configDir,
    account,
    label,
    labelSource,
    labelColor: envColor !== undefined && COLORS.includes(envColor.trim()) ? envColor.trim() : base.labelColor,
    stateFile,
    statePath,
    stateSource,
  }
}

// One notch per full 10%; the first one lights up below 10% too, so any use shows.
function notches(percent: number) {
  let full = Math.max(0, Math.min(SEGMENTS, Math.floor((percent / 100) * SEGMENTS)))
  if (percent > 0 && full === 0) full = 1
  return full
}

function resetTime(iso: string | undefined, locale: string) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

// A window's name in the session's language; one the band does not know keeps its own, with spaces.
function windowName(names: Record<string, string>, kind: string) {
  return names[kind] ?? kind.replace(/_/g, ' ')
}

// "claude-opus-5-5[1m]" → "Opus 5.5"; any other name is kept as it is.
function modelName(id: string) {
  const r = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/i.exec(id)
  if (!r) return id
  const family = (r[1] ?? '').charAt(0).toUpperCase() + (r[1] ?? '').slice(1)
  return r[3] ? `${family} ${r[2]}.${r[3]}` : `${family} ${r[2]}`
}

function sorted(windows: readonly Window[]) {
  const rank = (k: string) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length)
  return [...windows].sort((a, b) => rank(a.kind) - rank(b.kind))
}

function demoWindows(): Window[] {
  const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString()
  return [
    { kind: 'five_hour', percentUsed: 74, resetsAt: inHours(2) },
    { kind: 'seven_day', percentUsed: 41, resetsAt: inHours(80) },
  ]
}

async function homeDir($: EngineInterface) {
  return ((await $.env.get('USERPROFILE')) || (await $.env.get('HOME')) || '').replace(/\\/g, '/')
}

// Answers true once the file is written.
async function writeStateFile($: EngineInterface, s: Settings, model: string, windows: readonly Window[]) {
  let sessionId: string | null = null
  try {
    sessionId = await $.session.id()
  } catch {
    /* no id: leave it null */
  }
  const pick = (kind: string) => {
    const w = windows.find(x => x.kind === kind)
    return w ? { usedPercent: w.percentUsed, resetsAt: w.resetsAt ?? null } : null
  }
  const body = {
    updatedAt: new Date().toISOString(),
    label: s.label || null,
    configDir: s.configDir,
    sessionId,
    model: model || null,
    fiveHour: pick('five_hour'),
    sevenDay: pick('seven_day'),
    windows: windows.map(w => ({ kind: w.kind, usedPercent: w.percentUsed, resetsAt: w.resetsAt ?? null })),
  }
  try {
    await $.fs.write(s.statePath, JSON.stringify(body, null, 2) + '\n')
    return true
  } catch {
    return false // the band keeps working without the file
  }
}

// Refresh what the band draws; `fresh` holds the windows of a new reading, null to keep the last ones.
// `replied` marks the end of a turn: after one, a band with no windows (an API key, not a subscription) hides.
// Answers true when it wrote the state file.
async function refresh($: EngineInterface, s: Settings, fresh: readonly Window[] | null, replied = false) {
  let model = ''
  try {
    model = modelName(await $.session.model())
  } catch {
    /* no model name: draw without it */
  }
  // Built inside the update, so figures that arrive meanwhile are not overwritten with the ones before them.
  let windows: Window[] = []
  await update($, reading, previous => {
    // Demo figures kept from before a reload never stand in for real ones.
    const kept = previous && !previous.isDemo ? previous.windows : []
    windows = s.isDemo ? demoWindows() : sorted(fresh ?? kept)
    const since = s.isDemo || fresh ? null : (previous?.since ?? null)
    return { model, windows, isDemo: s.isDemo, hasReplied: replied || previous?.hasReplied === true, since }
  })

  if (!s.isDemo && s.statePath && fresh && fresh.length > 0) return writeStateFile($, s, model, windows)
  return false
}

// Before the first reply the engine has no figures yet: take those another session of the same account
// left in the state file, with their age, as long as their windows have not reset since.
// Answers the windows taken and when they were written, or null.
async function fromStateFile($: EngineInterface, s: Settings) {
  if (s.isDemo || !s.statePath) return null
  try {
    const body = JSON.parse(await $.fs.read(s.statePath)) as {
      updatedAt?: unknown
      configDir?: unknown
      windows?: { kind?: unknown; usedPercent?: unknown; resetsAt?: unknown }[]
    }
    const at = Date.parse(String(body.updatedAt))
    const sameFolder = String(body.configDir ?? '').toLowerCase() === s.configDir.toLowerCase()
    if (!sameFolder || isNaN(at) || !Array.isArray(body.windows)) return null
    const now = await $.clock.now()
    if (now - at > STATE_FILE_MAX_AGE_MS) return null // a window without a reset time would stand forever
    const windows: Window[] = []
    for (const w of body.windows) {
      // Only a window's name and a finite figure: what the file holds ends up in notes Claude reads.
      if (typeof w.kind !== 'string' || !/^[a-z_]{1,40}$/.test(w.kind)) continue
      if (typeof w.usedPercent !== 'number' || !Number.isFinite(w.usedPercent) || w.usedPercent < 0 || w.usedPercent > 1000) continue
      const resetsAt = typeof w.resetsAt === 'string' ? w.resetsAt : undefined
      windows.push(resetsAt ? { kind: w.kind, percentUsed: w.usedPercent, resetsAt } : { kind: w.kind, percentUsed: w.usedPercent })
    }
    const held = current(windows, now) // a window that has reset since has started again
    return held.length > 0 ? { windows: sorted(held), at } : null
  } catch {
    return null // no file yet, or not one of ours
  }
}

function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all)
}

// "12 min", "3 h". `round` is Math.floor for a wait, so a reset in 2 h 31 min is not given as 3 h.
function duration(ms: number, round: (n: number) => number = Math.round) {
  const minutes = Math.max(1, round(ms / 60_000))
  return minutes < 120 ? `${minutes} min` : `${round(minutes / 60)} h`
}

// Two reset times are the same when they are the same instant, within a minute, however they are written.
function sameReset(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) return !a && !b
  return Math.abs(Date.parse(a) - Date.parse(b)) <= 60_000 || a === b
}

// The guard's look at a reading: what each window crossed since it last spoke. Answers the notes to give,
// in the session's language; `at` is when the figures were taken (earlier than now for the state file's).
async function guardNotes($: EngineInterface, s: Settings, windows: readonly Window[], at: number) {
  const t = TEXTS[s.language]
  const now = await $.clock.now()
  const marks = { ...(await read($, guardMarks)) }
  const notes: string[] = []

  for (const w of windows) {
    const percent = Math.round(w.percentUsed)
    const resetsAt = w.resetsAt ?? null
    const old = marks[w.kind]
    const mark: GuardMark =
      old && sameReset(old.resetsAt, resetsAt) ? { ...old } : { resetsAt, level: 0, hasForecast: false, baseAt: at, basePercent: percent }
    if (percent < s.guardWarnAt) mark.level = 0 // fell back under: speak again next time

    const level = percent >= s.guardStopAt ? 2 : percent >= s.guardWarnAt ? 1 : 0
    const resetMs = resetsAt ? Date.parse(resetsAt) - now : NaN
    const values = {
      window: windowName(t.windows, w.kind),
      percent: String(percent),
      reset: resetTime(resetsAt ?? undefined, t.locale),
      minutes: String(Math.max(1, Math.round(resetMs / 60_000))),
    }

    if (level > mark.level) {
      mark.level = level
      const template =
        level === 2
          ? resetMs > 0 && resetMs <= RESET_SOON_MS
            ? t.resetSoonNote
            : s.guardStopText || t.stopNote
          : s.guardWarnText || t.warnNote
      notes.push(fill(template, values))
    } else if (level < 2 && !mark.hasForecast && resetMs > 0 && resetMs <= FORECAST_HORIZON_MS) {
      const elapsed = at - mark.baseAt
      const rise = percent - mark.basePercent
      if (
        elapsed >= FORECAST_MIN_MS &&
        rise >= FORECAST_MIN_RISE &&
        percent >= FORECAST_MIN_PERCENT &&
        percent + (rise / elapsed) * resetMs >= 100
      ) {
        mark.hasForecast = true
        notes.push(fill(t.forecastNote, values))
      }
    }
    marks[w.kind] = mark
  }

  await update($, guardMarks, () => marks)
  const age = now - at >= 60_000 ? fill(t.dataAge, { age: duration(now - at) }) : ''
  return notes.map(n => n + age)
}

// Gives the guard's notes: a toast for the person, and with "instruct" a note Claude reads with its next request.
async function guard($: EngineInterface, s: Settings, windows: readonly Window[], at: number) {
  if (s.guard === 'off' || s.isDemo || windows.length === 0) return
  const notes = await guardNotes($, s, windows, at)
  for (const note of notes) $.ui.toast(note, { timeoutMs: 10_000 })
  if (s.guard !== 'instruct' || notes.length === 0) return
  try {
    await $.session.append({
      message: { type: 'user', name: 'usage-band.guard', content: [{ type: 'text', text: notes.join('\n') }] },
    })
  } catch {
    /* refused: the toast has told the person */
  }
}

// A new reading: draw it, write it, and let the guard look at it. Answers true when it wrote the state file.
async function take($: EngineInterface, s: Settings, windows: readonly Window[]) {
  const written = await refresh($, s, windows.length > 0 ? windows : null)
  if (windows.length > 0 && s.guard !== 'off') await guard($, s, windows, await $.clock.now())
  return written
}

// The estimate keeps this many finished requests, and sends a progress note each time a window rises this much.
const HISTORY_SIZE = 10
const PROGRESS_STEP = 2

type Texts = (typeof TEXTS)[keyof typeof TEXTS]

// "at 17:10" for a reset within the day, "on Wed at 21:00" for a later one.
function resetWhen(iso: string | undefined, t: Texts, now: number) {
  if (!iso) return ''
  const at = Date.parse(iso)
  if (isNaN(at)) return ''
  const time = resetTime(iso, t.locale)
  if (at - now < 20 * 3_600_000) return fill(t.resetAt, { time })
  return fill(t.resetOn, { day: new Date(at).toLocaleDateString(t.locale, { weekday: 'short' }), time })
}

// What recent requests took: a range of points per window, and a range of minutes. A request with no
// figures for a window (it began before any, or the window reset meanwhile) is left out of that window's points.
function historyText(t: Texts, windows: readonly Window[], history: readonly RequestCost[]) {
  const costs = windows.flatMap(w => {
    const points = history.flatMap(h => h.cost[w.kind] ?? [])
    if (points.length === 0) return []
    const min = Math.min(...points)
    const max = Math.max(...points)
    const avg = (points.reduce((a, b) => a + b, 0) / points.length).toLocaleString(t.locale, { maximumFractionDigits: 1 })
    const window = windowName(t.windows, w.kind)
    return [
      min === max
        ? fill(t.historyCostSame, { window, max: String(max) })
        : fill(t.historyCost, { window, min: String(min), max: String(max), avg }),
    ]
  })
  if (costs.length === 0) return t.historyNone
  const minutes = history.map(h => Math.max(1, Math.round(h.ms / 60_000)))
  const min = Math.min(...minutes)
  const max = Math.max(...minutes)
  return fill(history.length === 1 ? t.historyOne : t.history, {
    count: String(history.length),
    costs: costs.join(', '),
    minutes: min === max ? fill(t.historyMinutesSame, { max: String(max) }) : fill(t.historyMinutes, { min: String(min), max: String(max) }),
  })
}

// The note that comes with each request: what is left of each window, when it resets and how long until then
// (Claude knows the date, not the time), and what recent requests took. `since`: when figures taken from the
// state file were written, null for live ones.
function budgetNote(t: Texts, windows: readonly Window[], history: readonly RequestCost[], now: number, since: number | null) {
  const parts = windows.map(w => {
    const percent = Math.round(w.percentUsed)
    const when = resetWhen(w.resetsAt, t, now)
    const wait = when ? duration(Date.parse(w.resetsAt ?? '') - now, Math.floor) : ''
    return (
      fill(t.budgetWindow, { window: windowName(t.windows, w.kind), percent: String(percent), left: String(Math.max(0, 100 - percent)) }) +
      (when ? fill(t.budgetReset, { when, wait }) : '')
    )
  })
  const age = since !== null && now - since >= 60_000 ? fill(t.dataAge, { age: duration(now - since) }) : ''
  return fill(t.budgetNote, { windows: parts.join('; ') + age, history: historyText(t, windows, history) })
}

// The windows whose figures still hold: one past its reset has started again, and its figures come with the next reply.
function current(windows: readonly Window[], now: number) {
  return windows.filter(w => !w.resetsAt || !(Date.parse(w.resetsAt) <= now)) // an unreadable reset time keeps the window
}

// Counts the cost of the request that ended, now that its last figures are in. Windows that reset meanwhile are left out.
async function settle($: EngineInterface) {
  const l = await read($, ledger)
  const start = l.start
  if (!start || start.ms === undefined) return
  const cost: Record<string, number> = {}
  for (const w of (await read($, reading))?.windows ?? []) {
    const from = start.percents[w.kind]
    if (from !== undefined && sameReset(start.resets[w.kind], w.resetsAt)) cost[w.kind] = Math.max(0, Math.round(w.percentUsed) - from)
  }
  const history = [...l.history, { cost, ms: start.ms }].slice(-HISTORY_SIZE)
  await update($, ledger, () => ({ start: null, history }))
}

// During a request, a note each time a window rose PROGRESS_STEP points since the last one, so a budget can be kept.
async function progress($: EngineInterface, t: Texts, windows: readonly Window[]) {
  const start = (await read($, ledger)).start
  if (!start || start.ms !== undefined) return
  const same = windows.filter(w => start.percents[w.kind] !== undefined && sameReset(start.resets[w.kind], w.resetsAt))
  const rose = same.some(w => Math.round(w.percentUsed) - (start.noted[w.kind] ?? 0) >= PROGRESS_STEP)
  if (!rose) return
  const now = await $.clock.now()
  const parts = same.map(w => {
    const percent = Math.round(w.percentUsed)
    return fill(t.progressWindow, {
      window: windowName(t.windows, w.kind),
      percent: String(percent),
      rise: String(Math.max(0, percent - (start.percents[w.kind] ?? percent))),
    })
  })
  const noted = { ...start.noted }
  for (const w of same) noted[w.kind] = Math.round(w.percentUsed)
  await update($, ledger, l => (l.start ? { ...l, start: { ...l.start, noted } } : l))
  const text = fill(t.progressNote, { minutes: String(Math.max(1, Math.round((now - start.at) / 60_000))), windows: parts.join(', ') })
  try {
    await $.session.append({ message: { type: 'user', name: 'usage-band.estimate', content: [{ type: 'text', text }] } })
  } catch {
    /* refused: the next request's note still has the figures */
  }
}

// The answer of /usage-band: what this session runs with, so a setup across accounts can be checked.
function report(s: Settings, r: Reading | null, lastWritten: Date | null, now: number) {
  const t = TEXTS[s.language]
  const from = (src: Source) => (t.sources[src] ? ` (${t.sources[src]})` : '')
  const lines = [
    `${t.folder}: ${s.configDir} (${t.account}: ${s.account || t.noAccount})`,
    `${t.label}: ${s.label ? `${s.label}${s.hasColors ? `, ${s.labelColor}` : ''}${from(s.labelSource)}` : t.noLabel}`,
    `${t.stateFile}: ${
      s.statePath
        ? `${s.statePath}${from(s.stateSource)}, ${
            lastWritten ? `${t.lastWritten} ${lastWritten.toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit' })}` : t.notYet
          }`
        : t.off
    }`,
    `${t.colors}: ${s.hasColors ? t.colorsOn : t.colorsOff}`,
  ]
  const figures = current(r?.windows ?? [], now).map(w => `${windowName(t.names, w.kind)} ${Math.round(w.percentUsed)}%`).join(' · ')
  const age = r?.since ? ` (${t.ago(duration(now - r.since))})` : ''
  lines.push(`${t.figures}: ${figures ? figures + age : t.none}`)
  lines.push(
    `${t.guard}: ${s.guard === 'off' ? t.off : `${s.guard}, ${s.guardWarnAt}% / ${s.guardStopAt}%`}` +
      (s.guardAgents === 'off' ? '' : `, ${t.agents} ${s.guardAgents === 'stop' ? s.guardStopAt : s.guardWarnAt}%`),
  )
  lines.push(`${t.estimate}: ${s.isEstimating ? fill(t.estimateOn, { askAt: String(s.estimateAskAt) }) : t.off}`)
  if (s.isDemo) lines.push(t.demoOn)
  return lines.join('\n')
}

// The state file setup offers: one per account, in a folder of its own.
const SETUP_STATE_FILE = '~/.claude-usage/{account}.json'

// /usage-band setup: six questions, then every answer written at once through /config's own path, so a
// question closed halfway changes nothing. A text typed under "Other" is taken as the label or the path;
// for the other questions it keeps the current value.
async function setup($: EngineInterface, s: Settings, isInteractive: boolean) {
  if (!isInteractive) return TEXTS[s.language].setup.noOne
  const ask = (question: string, options: string[]) => $.ui.ask(question, { options, header: 'usage-band' })
  const values = { warn: String(s.guardWarnAt), stop: String(s.guardStopAt) }
  // Each answer: the option it sets, the value written, and the words the summary shows for it.
  const answers: { field: keyof (typeof TEXTS)['en']['setup']['fields']; value: string | boolean | null; shown: string }[] = []
  let language = s.language
  try {
    const lang = await ask('Language of the band? / Lingua della riga?', ['English', 'Italiano'])
    language = lang === 'Italiano' ? 'it' : lang === 'English' ? 'en' : s.language
    answers.push({ field: 'language', value: language, shown: language === 'it' ? 'Italiano' : 'English' })
    const u = TEXTS[language].setup

    const label = (await ask(u.label, [u.labelNone, u.labelAuto])).trim()
    const labelValue = label === u.labelNone ? '' : label === u.labelAuto ? 'auto' : label
    answers.push({ field: 'label', value: labelValue, shown: labelValue === '' || labelValue === 'auto' ? label : labelValue })

    // A typed path counts only when it is a full one; anything else leaves the option as it was (null).
    const state = (await ask(u.state, [u.stateOff, SETUP_STATE_FILE])).trim()
    const stateValue = state === u.stateOff ? '' : /^~[\\/]/.test(state) || isFullPath(state) ? state : null
    answers.push({ field: 'stateFile', value: stateValue, shown: state })

    const guardLabels: Record<GuardMode, string> = { off: u.guardOff, notify: u.guardNotify, instruct: u.guardInstruct }
    const guard = await ask(fill(u.guard, values), Object.values(guardLabels))
    const guardValue = (Object.keys(guardLabels) as GuardMode[]).find(k => guardLabels[k] === guard) ?? s.guard
    answers.push({ field: 'guard', value: guardValue, shown: guardLabels[guardValue] })

    const gateLabels: Record<AgentGate, string> = {
      off: u.agentsOff,
      warn: fill(u.agentsWarn, values),
      stop: fill(u.agentsStop, values),
    }
    const agents = await ask(u.agents, Object.values(gateLabels))
    const gateValue = (Object.keys(gateLabels) as AgentGate[]).find(k => gateLabels[k] === agents) ?? s.guardAgents
    answers.push({ field: 'guardAgents', value: gateValue, shown: gateLabels[gateValue] })

    const estimate = await ask(u.estimate, [u.estimateYes, u.estimateNo])
    const isEstimating = estimate === u.estimateYes ? true : estimate === u.estimateNo ? false : s.isEstimating
    answers.push({ field: 'estimate', value: isEstimating, shown: isEstimating ? u.estimateYes : u.estimateNo })
  } catch {
    return TEXTS[language].setup.cancelled
  }

  const t = TEXTS[language]
  let keys: string[] = []
  try {
    keys = (await $.config.list()).map(row => row.key)
  } catch {
    /* no list: try the usual key */
  }
  const lines: string[] = [t.setup.done]
  for (const { field, value, shown } of answers) {
    const key = keys.find(k => k.startsWith('usage-band') && k.endsWith(`.${field}`)) ?? `usage-band.${field}`
    let deny = value === null ? t.setup.notFullPath : ''
    try {
      if (value !== null) deny = (await $.config.set({ key, value })).deny ?? ''
    } catch (err) {
      deny = err instanceof Error ? err.message : String(err)
    }
    lines.push(`  ${t.setup.fields[field]}: ${shown}${deny ? ` (${fill(t.setup.refused, { reason: deny })})` : ''}`)
  }
  lines.push(t.setup.more)
  return lines.join('\n')
}

export const register: Register = (on, options) => {
  // The options, resolved against the environment once the session starts (a reload starts it again).
  let s = settingsFrom(options)
  const t = TEXTS[s.language]
  let lastWritten: Date | null = null
  let isInteractive = true
  // The main loop's turn in progress, and the answer to the agent question asked in it.
  let mainTurn = ''
  let agentAnswer: { turnId: string; isYes: Promise<boolean> } | null = null
  const wrote = (isWritten: boolean) => {
    if (isWritten) lastWritten = new Date()
  }

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    isInteractive = e.isInteractive
    try {
      s = await resolveSettings($, settingsFrom(options))
    } catch {
      /* no environment: keep the options */
    }
    try {
      await $.command.register({ name: 'usage-band', description: t.command })
    } catch {
      /* no command: the band still works */
    }
    let windows: readonly Window[] = []
    try {
      windows = (await $.session.usage()).rateLimits
    } catch {
      /* no figures yet */
    }
    const stored = windows.length === 0 ? await fromStateFile($, s) : null
    if (stored) {
      await refresh($, s, null)
      await update($, reading, r => (r && !r.isDemo ? { ...r, windows: stored.windows, since: stored.at } : r))
      await guard($, s, stored.windows, stored.at)
    } else {
      wrote(await take($, s, windows))
    }
    return result
  })

  // The fixed line that tells Claude what the guard's notes mean: the same text every turn, so it stays cached.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const sections = [...composed.sections]
    if (s.guard === 'instruct') sections.push({ id: 'usage-band:guard', text: t.guardPrompt, scope: 'session' })
    if (s.isEstimating) {
      // In claude -p or the SDK nobody can answer: a question there would end the run with the work undone.
      const over = isInteractive ? t.estimateAsk : t.estimateAlone
      sections.push({ id: 'usage-band:estimate', text: fill(t.estimatePrompt, { askAt: String(s.estimateAskAt), over }), scope: 'session' })
    }
    return sections.length === composed.sections.length ? composed : { sections }
  })

  // The estimate: with each new request, what is left and what recent requests took. A prompt typed into a
  // running turn, or a slash command, gets no note.
  on('prompt.submit', async ($, e, next) => {
    if (!s.isEstimating || e.command || e.turnId) return next(e)
    await settle($)
    const r = await read($, reading)
    const now = await $.clock.now()
    const windows = current(r?.windows ?? [], now)
    if (!r || r.isDemo || windows.length === 0) return next(e)
    const note = budgetNote(t, windows, (await read($, ledger)).history, now, r.since)
    return next({ ...e, context: [...(e.context ?? []), note] })
  }).catch(($, e, next) => next(e)) // a band that fails never holds a prompt back

  // Where each window stood when the request began, so its cost can be counted.
  on('turn.start', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId) mainTurn = e.turnId
    if (!s.isEstimating || e.agentId) return result
    await settle($)
    const r = await read($, reading)
    if (!r || r.isDemo) return result
    const percents: Record<string, number> = {}
    const resets: Record<string, string | null> = {}
    // Figures from the state file may be hours old: counted from them, the request would take in all the use
    // made elsewhere since. Such a request is left out of the points, as one with no figures is.
    for (const w of r.since === null ? r.windows : []) {
      percents[w.kind] = Math.round(w.percentUsed)
      resets[w.kind] = w.resetsAt ?? null
    }
    const at = await $.clock.now()
    await update($, ledger, l => ({ ...l, start: { turnId: e.turnId, at, percents, resets, noted: { ...percents } } }))
    return result
  })

  // The optional confirmation before an agent starts past a threshold: the person decides, not the band.
  // Agents started in the same turn share one question: started together, they would each ask it. A yes holds
  // for the rest of the turn; a no only for the agents that asked with it, so a later try asks again.
  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    if (s.guardAgents === 'off' || !isInteractive) return next(e)
    const r = await read($, reading)
    const limit = s.guardAgents === 'stop' ? s.guardStopAt : s.guardWarnAt
    const windows = current(r?.windows ?? [], await $.clock.now())
    const worst = windows.reduce<Window | null>((a, w) => (!a || w.percentUsed > a.percentUsed ? w : a), null)
    if (!r || r.isDemo || !worst || Math.round(worst.percentUsed) < limit) return next(e)
    const values = { window: windowName(t.windows, worst.kind), percent: String(Math.round(worst.percentUsed)) }
    if (agentAnswer?.turnId !== mainTurn) {
      const asked = $.ui.ask(fill(t.agentAsk, values), { options: [t.agentYes, t.agentNo], header: 'usage-band' })
      agentAnswer = { turnId: mainTurn, isYes: asked.then(a => a === t.agentYes, () => false) } // dismissed: no
    }
    const shared = agentAnswer
    if (await shared.isYes) return next(e)
    if (agentAnswer === shared) agentAnswer = null
    return { deny: fill(t.agentDenied, values) }
  }).catch(($, e, next) => next(e)) // a band that fails never holds an agent back

  on('command.run', { command: 'usage-band' }, async ($, e) => ({
    text:
      e.args.trim().toLowerCase() === 'setup'
        ? await setup($, s, isInteractive)
        : report(s, await read($, reading), lastWritten, await $.clock.now()),
    isTextDisplayOnly: true,
  }))

  // New figures arrive with each reply.
  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      wrote(await take($, s, e.rateLimits))
      if (s.isEstimating && !s.isDemo) await progress($, t, e.rateLimits)
    }
    return next(e)
  })

  // The model can change with /model: read it again at the end of each turn. The end of a request is
  // marked here; its cost is counted at the next one.
  on('turn.complete', async ($, e, next) => {
    await refresh($, s, null, true)
    if (s.isEstimating && !e.agentId) {
      const ms = e.durationMs
      await update($, ledger, l => (l.start && l.start.turnId === e.turnId ? { ...l, start: { ...l.start, ms } } : l))
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const r = await read($, reading)
    if (e.props.hasSurvey || r === null) return next(e)
    // No windows after a reply: this account has no plan limits to show.
    if (r.windows.length === 0 && r.hasReplied) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    const showLabel = isTerminal && s.label !== ''
    const showModel = isTerminal && s.showModel && r.model !== ''
    // Without colors the row keeps only bold and dim: the percentage says where a window stands.
    const color = (p: number) =>
      !s.hasColors ? undefined : p >= s.alertAt ? 'error' : p >= s.warnAt ? 'warning' : 'success'
    const faint = s.hasColors ? { color: 'subtle' as const } : { dimColor: true }
    const now = await $.clock.now()
    const windows = current(r.windows, now)
    const age = r.since !== null && windows.length > 0 ? t.ago(duration(now - r.since)) : ''

    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
        {showLabel || showModel || r.isDemo ? (
          <Box flexDirection="row" columnGap={1}>
            {showLabel ? (
              <Text
                weight="bold"
                {...(s.hasColors
                  ? {
                      color: DARK_BACKGROUNDS.includes(s.labelColor) ? 'white' : 'black',
                      backgroundColor: s.labelColor,
                    }
                  : { inverse: true })}
              >
                {` ${s.label} `}
              </Text>
            ) : null}
            {showModel ? <Text weight="bold">{r.model}</Text> : null}
            {r.isDemo ? <Text dimColor>({t.demo})</Text> : null}
          </Box>
        ) : null}
        {windows.length === 0 ? <Text dimColor>{r.hasReplied ? t.waitingNew : t.waiting}</Text> : null}
        {windows.map(w => {
          const p = Math.round(w.percentUsed)
          const full = notches(p)
          const time = w.kind === 'five_hour' ? resetTime(w.resetsAt, t.locale) : ''
          return (
            <Box key={w.kind} flexDirection="row">
              <Text dimColor>{windowName(t.names, w.kind) + ' '}</Text>
              <Text color={color(p)}>{'▰'.repeat(full)}</Text>
              <Text {...faint}>{'▱'.repeat(SEGMENTS - full)}</Text>
              <Text color={color(p)} tabular>
                {' ' + String(p).padStart(3) + '%'}
              </Text>
              {time ? <Text {...faint}>{' ↻ ' + time}</Text> : null}
            </Box>
          )
        })}
        {age ? <Text {...faint}>{age}</Text> : null}
      </Box>
    )
  })
}
