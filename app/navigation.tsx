import { useRef, useState, type PointerEvent } from "react"
import { Icon } from "./icons"
import "./nav.css"

const sections = ["Кошелёк", "История", "Адреса", "Обмен", "Настройки"] as const

function haptic() {
  ;(window as any).Telegram?.WebApp?.HapticFeedback?.selectionChanged()
}

export function Navigation({
  tab,
  navigate,
}: {
  tab: string
  navigate: (label: string) => void
}) {
  const [over, setOver] = useState<number | null>(null)
  const drag = useRef<{
    id: number
    start: number
    left: number
    width: number
    index: number
    moving: boolean
  } | null>(null)

  const current = Math.max(
    0,
    sections.findIndex((label) => label === tab),
  )
  const active = over ?? (tab === "Чеки" ? 0 : sections.findIndex((l) => l === tab))

  function reset(event: PointerEvent<HTMLElement>) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    setOver(null)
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
          index: current,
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
        const index = Math.round(offset)
        if (index !== state.index) {
          state.index = index
          haptic()
        }
        setOver(index)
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
      {sections.map((label, i) => (
        <button
          key={label}
          aria-current={active === i ? "page" : undefined}
          onClick={() => {
            if (active !== i) haptic()
            navigate(label)
          }}
        >
          <Icon name={label === "Обмен" ? "Обменять" : label} />
          {label}
        </button>
      ))}
    </nav>
  )
}
