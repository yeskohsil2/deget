import { useRef, type PointerEvent } from "react"
import { Icon } from "./icons"

const sections = ["Кошелёк", "История", "Адреса", "Обмен", "Настройки"] as const

export function Navigation({
  tab,
  navigate,
}: {
  tab: string
  navigate: (label: string) => void
}) {
  const drag = useRef<{
    id: number
    start: number
    left: number
    width: number
    moving: boolean
  } | null>(null)

  function reset(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    event.currentTarget.style.removeProperty("--slide")
    delete event.currentTarget.dataset.dragging
  }

  function position(x: number, left: number, width: number) {
    return Math.max(0, Math.min(sections.length - 1, (x - left) / width - 0.5))
  }

  return (
    <nav
      aria-label="Основные разделы"
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || drag.current) return
        const bar = event.currentTarget
        const first = bar.querySelector("button")
        if (!first) return
        drag.current = {
          id: event.pointerId,
          start: event.clientX,
          left: bar.getBoundingClientRect().left + first.offsetLeft,
          width: (bar.clientWidth - 2 * first.offsetLeft) / sections.length,
          moving: false,
        }
      }}
      onPointerMove={(event) => {
        const state = drag.current
        if (!state || state.id !== event.pointerId) return
        const bar = event.currentTarget
        if (!state.moving) {
          if (Math.abs(event.clientX - state.start) < 6) return
          bar.setPointerCapture(event.pointerId)
          bar.dataset.dragging = "true"
          state.moving = true
        }
        const offset = position(event.clientX, state.left, state.width)
        bar.style.setProperty("--slide", offset * 100 + "%")
      }}
      onPointerUp={(event) => {
        const state = drag.current
        if (!state || state.id !== event.pointerId) return
        reset(event)
        if (!state.moving) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (
          event.clientY < bounds.top - 32 ||
          event.clientY > bounds.bottom + 32
        )
          return
        const index = Math.round(
          position(event.clientX, state.left, state.width),
        )
        navigate(sections[index])
      }}
      onPointerLeave={(event) => {
        if (!drag.current?.moving) reset(event)
      }}
      onPointerCancel={reset}
      onLostPointerCapture={(event) => {
        if (event.target === event.currentTarget) reset(event)
      }}
    >
      {sections.map((label) => (
        <button
          key={label}
          aria-current={
            tab === label || (tab === "Чеки" && label === "Кошелёк")
              ? "page"
              : undefined
          }
          onClick={() => navigate(label)}
        >
          <Icon name={label === "Обмен" ? "Обменять" : label} />
          {label}
        </button>
      ))}
    </nav>
  )
}
