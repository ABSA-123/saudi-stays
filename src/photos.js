export const MAX_STAY_PHOTOS = 5
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const PHOTO_EXTENSIONS = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
})

export function photoSelectionError(files, alreadySelected = 0) {
  if (!files.length && alreadySelected === 0) return 'Choose at least one listing photo.'
  if (files.length + alreadySelected > MAX_STAY_PHOTOS) return 'Choose up to five listing photos.'

  for (const file of files) {
    if (!Object.hasOwn(PHOTO_EXTENSIONS, file.type)) return 'Choose JPEG, PNG, or WebP photos.'
    if (file.size === 0 || file.size > MAX_PHOTO_BYTES) {
      return 'Each photo must be between 1 byte and 5 MB.'
    }
  }
  return ''
}

export async function isSupportedPhoto(file) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpeg = [0xff, 0xd8, 0xff]
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const riff = [0x52, 0x49, 0x46, 0x46]
  const webp = [0x57, 0x45, 0x42, 0x50]
  switch (file.type) {
    case 'image/jpeg': return jpeg.every((byte, index) => header[index] === byte)
    case 'image/png': return png.every((byte, index) => header[index] === byte)
    case 'image/webp':
      return riff.every((byte, index) => header[index] === byte) &&
        webp.every((byte, index) => header[index + 8] === byte)
    default: return false
  }
}
