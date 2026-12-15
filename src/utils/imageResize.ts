export const IMAGE_PROCESSING_CONFIG = {
  mainMaxLongEdge: 1920,
  mainJpegQuality: 0.84,
  thumbnailMaxLongEdge: 320,
  thumbnailJpegQuality: 0.72,
} as const;

export function computeTargetResize(
  width: number,
  height: number,
  maxLongEdge: number
): { width?: number; height?: number } | null {
  if (width <= 0 || height <= 0) return null;
  const longEdge = Math.max(width, height);
  if (longEdge <= maxLongEdge) {
    // Do not enlarge lower-resolution photographs
    return null;
  }
  if (width >= height) {
    return { width: maxLongEdge };
  }
  return { height: maxLongEdge };
}
