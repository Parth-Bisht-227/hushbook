// One AI request at a time. Shop categories, People hints and the month sentence can all want
// Gemini Nano at once (after an import); parallel on-device sessions can exhaust GPU memory and crash
// Chrome's model process, so every call waits for the previous one to finish.
let tail: Promise<unknown> = Promise.resolve()

export function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = tail.then(task, task)
  tail = run.catch(() => undefined)
  return run
}

/** Reject if the model hasn't answered in `ms` (the wait in the queue isn't counted). */
export const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('The AI took too long to answer.')), ms)),
  ])

/** A model call that waits its turn, then gets `ms` to answer. */
export const queued = <T,>(call: () => Promise<T>, ms: number) => oneAtATime(() => withTimeout(call(), ms))
