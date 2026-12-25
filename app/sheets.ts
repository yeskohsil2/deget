export function watchSheets() {
  let sheet: HTMLDialogElement | undefined
  let motion: Animation | undefined
  let start = 0
  let left = 0
  let distance = 0
  let time = 0
  function cancel() {
    motion?.cancel()
    motion = undefined
    sheet = undefined
  }
  function begin(event: TouchEvent) {
    cancel()
    if (event.touches.length !== 1 || !(event.target instanceof Element)) return
    const dialog = event.target.closest("dialog[open]")
    const point = event.touches[0]
    if (
      !(dialog instanceof HTMLDialogElement) ||
      dialog.scrollTop > 0 ||
      event.target.closest("button,input,select,textarea,a,code") ||
      point.clientY - dialog.getBoundingClientRect().top > 108 ||
      point.clientY < dialog.getBoundingClientRect().top
    )
      return
    sheet = dialog
    start = point.clientY
    left = point.clientX
    distance = 0
    time = event.timeStamp
  }
  function move(event: TouchEvent) {
    if (!sheet) return
    if (event.touches.length !== 1 || !sheet.open) return cancel()
    const point = event.touches[0]
    distance = point.clientY - start
    if (
      distance < -6 ||
      Math.abs(point.clientX - left) > Math.max(12, distance)
    )
      return cancel()
    if (distance < 3) return
    if (event.cancelable) event.preventDefault()
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    if (!motion) {
      motion = sheet.animate([{ translate: "0 0" }, { translate: "0 100%" }], {
        duration: 1000,
        fill: "both",
      })
      motion.pause()
    }
    motion.currentTime = Math.min(1000, (distance * 1000) / sheet.offsetHeight)
  }
  function finish(event: TouchEvent) {
    if (!sheet) return
    const target = sheet
    const dismiss =
      distance > 56 || (distance > 24 && event.timeStamp - time < 280)
    const slide = motion
    motion = undefined
    sheet = undefined
    function close() {
      if (dismiss && target.open) {
        if (typeof target.requestClose === "function") target.requestClose()
        else if (
          target.dispatchEvent(new Event("cancel", { cancelable: true }))
        )
          target.close()
      }
      slide?.cancel()
    }
    if (!slide) return close()
    slide.playbackRate = dismiss ? 5 : -4
    slide.onfinish = close
    slide.play()
  }
  document.addEventListener("touchstart", begin, { passive: true })
  document.addEventListener("touchmove", move, { passive: false })
  document.addEventListener("touchend", finish)
  document.addEventListener("touchcancel", cancel)
  return () => {
    cancel()
    document.removeEventListener("touchstart", begin)
    document.removeEventListener("touchmove", move)
    document.removeEventListener("touchend", finish)
    document.removeEventListener("touchcancel", cancel)
  }
}
