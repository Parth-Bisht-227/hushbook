// Remote Config: which Gemini models the cloud calls use, changeable from the Firebase console
// without a redeploy (e.g. if a model is slow or retired). The app ships with defaults and fetches
// the live values at start (at most once an hour); offline or on any error it keeps the defaults.
// Only Gemini 3.x names are accepted (project rule: never 1.x / 2.x).
import { fetchAndActivate, getRemoteConfig, getString } from 'firebase/remote-config'
import { app } from './app'

export const MODEL_DEFAULTS = {
  model_cloud_fast: 'gemini-3.5-flash-lite',
  model_cloud_chat: 'gemini-3.5-flash-lite', // gemini-3.8-flash hung (no answer in 90 s) on this project
} as const
export type ModelKey = keyof typeof MODEL_DEFAULTS

const remoteConfig = getRemoteConfig(app)
remoteConfig.settings.minimumFetchIntervalMillis = import.meta.env.DEV ? 60_000 : 60 * 60 * 1000
remoteConfig.settings.fetchTimeoutMillis = 8_000
remoteConfig.defaultConfig = { ...MODEL_DEFAULTS }

/** Resolves once live values are active (false: using the defaults). */
export const remoteConfigReady: Promise<boolean> = navigator.onLine
  ? fetchAndActivate(remoteConfig).catch((e) => {
      console.warn('Remote Config unavailable, using built-in model names', e)
      return false
    })
  : Promise.resolve(false)

export function modelName(key: ModelKey): string {
  const v = getString(remoteConfig, key).trim()
  return /^gemini-3(\.\d+)?-[a-z0-9.-]+$/.test(v) ? v : MODEL_DEFAULTS[key]
}
