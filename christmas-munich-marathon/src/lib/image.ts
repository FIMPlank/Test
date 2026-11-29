export interface CompressedImage {
  blob: Blob
  width: number
  height: number
}

const MAX_SIDE = 1600
const QUALITY = 0.8

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch {
      /* fall through to <img> (older Safari, some formats) */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch (e) {
    URL.revokeObjectURL(url)
    throw new Error('unsupported_image')
  }
}

/**
 * Downscale to max 1600 px on the long side and re-encode as JPEG ~0.8.
 * Re-encoding via canvas drops all EXIF metadata (incl. GPS) while the
 * orientation is baked into the pixels.
 */
export async function compressImage(file: Blob): Promise<CompressedImage> {
  const img = await decode(file)
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no_canvas')
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img.source, 0, 0, width, height)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode_failed'))), 'image/jpeg', QUALITY),
    )
    return { blob, width, height }
  } finally {
    img.close()
  }
}
