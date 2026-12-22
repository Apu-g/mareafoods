export function createWaterArt(
  host: HTMLElement,
  opts?: {waterline?: number; strength?: number; src?: string; image?: HTMLImageElement}
): {canvas: HTMLCanvasElement; dispose: () => void} | null;
