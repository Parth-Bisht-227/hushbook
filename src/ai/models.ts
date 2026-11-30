// The ONE place that decides where each AI task may run.
// Privacy rule: raw statement text → ONLY_ON_DEVICE. Only pre-sanitized input may use
// PREFER_ON_DEVICE (its fallback goes to the cloud). Chat with tools → ONLY_IN_CLOUD.
import {
  getGenerativeModel,
  InferenceMode,
  type GenerativeModel,
  type Schema,
  type Tool,
} from 'firebase/ai'
import { ai } from '@/firebase/app'
import { modelName } from '@/firebase/config'

// Model names come from Remote Config (src/firebase/config.ts), with built-in defaults; read each
// time a model is created, so a change in the console applies without a redeploy.
export const MODEL_NAMES = {
  get cloudFast() {
    return modelName('model_cloud_fast')
  },
  get cloudChat() {
    return modelName('model_cloud_chat')
  },
}

const EN_TEXT = [{ type: 'text' as const, languages: ['en'] }]

type JsonTaskOptions = {
  /** Gemini (cloud) schema, built with Schema.object(...) */
  schema: Schema
  /** Same shape as plain JSON Schema, for Chrome's Prompt API `responseConstraint` */
  jsonSchema: object
  system?: string
}

/** Raw narrations, amounts, names: never allowed to leave the device. */
export function rawTextModel({ jsonSchema, system }: Omit<JsonTaskOptions, 'schema'>): GenerativeModel {
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: EN_TEXT,
        expectedOutputs: EN_TEXT,
        initialPrompts: system ? [{ role: 'system', content: [{ type: 'text', value: system }] }] : undefined,
      },
      promptOptions: { responseConstraint: jsonSchema },
    },
    // No inCloudParams: in ONLY_ON_DEVICE mode the SDK throws instead of falling back.
  })
}

/** Sanitized business names only: on-device first, cloud fallback (shown in Privacy Preview first). */
export function sanitizedModel({ schema, jsonSchema, system }: JsonTaskOptions): GenerativeModel {
  return getGenerativeModel(ai, {
    mode: InferenceMode.PREFER_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: EN_TEXT,
        expectedOutputs: EN_TEXT,
        initialPrompts: system ? [{ role: 'system', content: [{ type: 'text', value: system }] }] : undefined,
      },
      promptOptions: { responseConstraint: jsonSchema },
    },
    inCloudParams: {
      model: MODEL_NAMES.cloudFast,
      systemInstruction: system,
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
    },
  })
}

/** "Ask": multi-turn chat with function calling. On-device can't do tools, so cloud only. */
export function chatModel(tools: Tool[], system: string, model = MODEL_NAMES.cloudChat): GenerativeModel {
  return getGenerativeModel(
    ai,
    { mode: InferenceMode.ONLY_IN_CLOUD, inCloudParams: { model, tools, systemInstruction: system } },
    { timeout: 60_000 }, // a stuck request becomes an error the screen can show
  )
}

/** Plain cloud text call (AI Lab smoke test). */
export function cloudTextModel(): GenerativeModel {
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: { model: MODEL_NAMES.cloudFast },
  })
}

/** A minimal on-device model, used only to trigger the one-time Gemini Nano download from a click. */
export function deviceProbeModel(): GenerativeModel {
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { createOptions: { expectedInputs: EN_TEXT, expectedOutputs: EN_TEXT } },
  })
}
