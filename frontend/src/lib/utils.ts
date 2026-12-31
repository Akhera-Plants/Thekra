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

/**
 * Which ends of a sideways-scrolling row still hide something, in reading order. `scrollLeft` is negative in a
 * right-to-left row, so only its size counts (round 9, و20: the practice tabs fade at a hidden end).
 */
export function hiddenEnds(el: { scrollLeft: number; scrollWidth: number; clientWidth: number }) {
  const offset = Math.abs(el.scrollLeft)
  const max = el.scrollWidth - el.clientWidth
  return { start: offset > 1, end: max - offset > 1 }
}
