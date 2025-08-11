export function formatFps(fps: number): string {
  if (!isFinite(fps)) return '0'
  return Math.round(fps).toString()
}


