export type PartHoverState = {
  visible: boolean
  x: number
  y: number
  text: string
}

let state: PartHoverState = { visible: false, x: 0, y: 0, text: "" }
const listeners = new Set<() => void>()

export function getPartHover(): PartHoverState {
  return state
}

export function setPartHover(next: PartHoverState): void {
  if (
    next.visible === state.visible &&
    next.x === state.x &&
    next.y === state.y &&
    next.text === state.text
  ) {
    return
  }
  state = next
  for (const listener of listeners) listener()
}

export function clearPartHover(): void {
  setPartHover({ visible: false, x: 0, y: 0, text: "" })
}

export function subscribePartHover(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
