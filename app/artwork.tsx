import {
  Component,
  lazy,
  Suspense,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { Cover } from "./cover"

const Scene = lazy(() => import("./scene"))
const preference = "(prefers-reduced-motion: reduce)"
let capable: boolean | undefined

function subscribe(update: () => void) {
  const query = matchMedia(preference)
  query.addEventListener("change", update)
  return () => query.removeEventListener("change", update)
}

function available() {
  if (matchMedia(preference).matches || navigator.hardwareConcurrency < 4)
    return false
  if (capable !== undefined) return capable
  const gpu = document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true })
  capable = Boolean(gpu && gpu.getParameter(gpu.MAX_TEXTURE_SIZE) >= 4096)
  gpu?.getExtension("WEBGL_lose_context")?.loseContext()
  return capable
}

class Fallback extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <Cover /> : this.props.children
  }
}

export function Artwork() {
  const enabled = useSyncExternalStore(subscribe, available, () => false)
  return (
    <div className="artwork" aria-hidden="true">
      <Fallback>
        {enabled ? (
          <Suspense fallback={<Cover />}>
            <Scene />
          </Suspense>
        ) : (
          <Cover />
        )}
      </Fallback>
    </div>
  )
}
