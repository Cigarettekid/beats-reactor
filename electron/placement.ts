import type { Settings } from '../shared/contracts.ts'
type Rect = { x: number; y: number; width: number; height: number }
export function bounds(c: Settings, area: Rect): Rect {
  const width = Math.min(
      area.width,
      Math.round(c.width),
      Math.floor((area.height * 4) / 3),
    ),
    height = Math.round(width * 0.75)
  const x = Math.min(Math.round(c.x), area.width - width),
    y = Math.min(Math.round(c.y), area.height - height)
  return {
    width,
    height,
    x: area.x + (c.anchor.endsWith('left') ? x : area.width - width - x),
    y: area.y + (c.anchor.startsWith('top') ? y : area.height - height - y),
  }
}
