import * as React from "react"

const MOBILE_BREAKPOINT = 768

const mobileQuery = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribe(notify: () => void) {
  const query = window.matchMedia(mobileQuery)
  query.addEventListener("change", notify)
  return () => query.removeEventListener("change", notify)
}

export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(mobileQuery).matches, () => false)
}
