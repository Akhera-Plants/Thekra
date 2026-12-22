export { cn } from "cn"

/**
 * One request at a time per key: a second call while the first runs is dropped (returns undefined). For a double click
 * that lands before React re-renders the button as disabled (round 9, و6 و7).
 */
export function createSingleFlight() {
  const running = new Set<string>()
  return async function run<T>(task: () => Promise<T>, key = ""): Promise<T | undefined> {
    if (running.has(key)) return undefined
    running.add(key)
    try {
      return await task()
    } finally {
      running.delete(key)
    }
  }
}
