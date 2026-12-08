import { ImagePlus } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { MAX_STAY_PHOTOS, PHOTO_EXTENSIONS, photoSelectionError } from './photos.js'

export function StayGallery({ urls, title }) {
  const [selected, setSelected] = useState(0)
  if (urls.length === 1) return <img className="detail-photo" src={urls[0]} alt={title} />

  return (
    <section className="stay-gallery" aria-label="Stay photos">
      <img className="detail-photo" src={urls[selected]} alt={`${title}, photo ${selected + 1} of ${urls.length}`} />
      <ul className="gallery-thumbnails">
        {urls.map((url, index) => (
          <li key={url}>
            <button
              type="button"
              className="gallery-thumbnail"
              aria-label={`Show photo ${index + 1} of ${urls.length}`}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              <img src={url} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      <span className="visually-hidden" aria-live="polite">Photo {selected + 1} of {urls.length}</span>
    </section>
  )
}

function PhotoPreview({ file }) {
  const [preview, setPreview] = useState('')
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  return preview && <img src={preview} alt="" />
}

export function PhotoPicker({ photos, onChange, disabled }) {
  const input = useRef(null)
  const helpId = useId()
  const [error, setError] = useState('')

  function addPhotos(event) {
    const files = Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    if (!files.length) return
    const validation = photoSelectionError(files, photos.length)
    setError(validation)
    if (validation) return
    onChange([...photos, ...files.map((file) => ({ file, id: crypto.randomUUID() }))])
  }

  function removePhoto(id) {
    setError('')
    onChange(photos.filter((photo) => photo.id !== id))
  }

  function makeCover(selected) {
    onChange([selected, ...photos.filter((photo) => photo.id !== selected.id)])
  }

  return (
    <fieldset className="photo-picker" disabled={disabled}>
      <legend>Listing photos</legend>
      <p className="muted" id={helpId}>Add up to {MAX_STAY_PHOTOS} JPEG, PNG, or WebP photos, 5 MB each.</p>
      <input
        ref={input}
        className="visually-hidden"
        tabIndex={-1}
        type="file"
        accept={Object.keys(PHOTO_EXTENSIONS).join(',')}
        multiple
        aria-label="Upload listing photos"
        aria-describedby={helpId}
        onChange={addPhotos}
      />
      <button
        type="button"
        className="button button-quiet"
        disabled={photos.length === MAX_STAY_PHOTOS}
        onClick={() => input.current?.click()}
      >
        <ImagePlus size={17} aria-hidden="true" /> Choose photos
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!!photos.length && (
        <ul className="photo-previews">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <div className="photo-preview">
                <PhotoPreview file={photo.file} />
                {index === 0 && <span>Cover</span>}
              </div>
              <div className="photo-actions">
                <span className="photo-filename" title={photo.file.name}>{photo.file.name}</span>
                <button className="text-button" type="button" aria-label={`Remove ${photo.file.name}`} onClick={() => removePhoto(photo.id)}>Remove</button>
                {index > 0 && (
                  <button className="text-button" type="button" aria-label={`Make ${photo.file.name} the cover`} onClick={() => makeCover(photo)}>Make cover</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  )
}
