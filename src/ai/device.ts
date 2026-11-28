// On-device model status, read straight from Chrome's Prompt API (`LanguageModel` global).
// The Firebase SDK does the same check internally; we read it ourselves to drive the
// "On-device AI" status chip and the one-time download button.

export type DeviceStatus = 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available'

type LanguageModelGlobal = {
  availability(options?: object): Promise<Exclude<DeviceStatus, 'unsupported'>>
}

const EN_TEXT = [{ type: 'text', languages: ['en'] }]

function languageModel(): LanguageModelGlobal | undefined {
  return (globalThis as unknown as { LanguageModel?: LanguageModelGlobal }).LanguageModel
}

export async function getDeviceStatus(): Promise<DeviceStatus> {
  const lm = languageModel()
  if (!lm) return 'unsupported' // not Chrome desktop, or Prompt API disabled
  try {
    return await lm.availability({ expectedInputs: EN_TEXT, expectedOutputs: EN_TEXT })
  } catch {
    return 'unavailable'
  }
}

export const DEVICE_STATUS_LABEL: Record<DeviceStatus, string> = {
  unsupported: 'Not supported in this browser',
  unavailable: 'Not available on this device',
  downloadable: 'Ready to download',
  downloading: 'Downloading…',
  available: 'Ready',
}
