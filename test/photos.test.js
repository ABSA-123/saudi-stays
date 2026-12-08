import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isSupportedPhoto, photoSelectionError } from '../src/photos.js'

const jpeg = new File([Uint8Array.from([0xff, 0xd8, 0xff])], 'sample.jpg', { type: 'image/jpeg' })
const png = new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'sample.png', { type: 'image/png' })
const webp = new File(['RIFF', Uint8Array.from([4, 0, 0, 0]), 'WEBP'], 'sample.webp', { type: 'image/webp' })

test('accepts one to five supported photos across multiple selections', () => {
  assert.equal(photoSelectionError([jpeg, png, webp], 2), '')
  assert.match(photoSelectionError([], 0), /at least one/)
  assert.match(photoSelectionError([jpeg, png], 4), /up to five/)
})

test('rejects unsupported types, empty files, and files above the per-photo limit', () => {
  assert.match(photoSelectionError([new File(['<svg/>'], 'sample.svg', { type: 'image/svg+xml' })]), /JPEG/)
  assert.match(photoSelectionError([new File([], 'empty.png', { type: 'image/png' })]), /5 MB/)
  assert.match(photoSelectionError([{ type: 'image/png', size: 5 * 1024 * 1024 + 1 }]), /5 MB/)
})

test('checks photo file headers independently of the declared MIME type', async () => {
  for (const photo of [jpeg, png, webp]) assert.equal(await isSupportedPhoto(photo), true)
  const disguise = new File(['plain text'], 'fake.png', { type: 'image/png' })
  assert.equal(await isSupportedPhoto(disguise), false)
})
