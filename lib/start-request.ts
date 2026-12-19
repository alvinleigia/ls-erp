/**
 * Own one read for the lifetime of an effect. Start after setup so that a
 * synchronous unmount (including a Strict Mode replay) never sends a request.
 * Pass the signal to fetch and check it again before committing parsed results.
 * Debounced reads can also return a function that clears their timer.
 */
export function startRequest(start: (signal: AbortSignal) => void | (() => void)) {
  const controller = new AbortController()
  let dispose: (() => void) | void

  queueMicrotask(() => {
    if (!controller.signal.aborted) dispose = start(controller.signal)
  })

  return () => {
    controller.abort()
    dispose?.()
  }
}
