import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { geoapifyKey } from './api.js'

const saudiCenter = [24.3, 44.2]
const pin = L.divIcon({ className: 'map-pin', iconSize: [22, 22], iconAnchor: [11, 11] })

export default function StayMap({ point, onPick }) {
  const node = useRef(null)
  const map = useRef(null)
  const marker = useRef(null)
  const initialPoint = useRef(point)
  const [tileFailed, setTileFailed] = useState(false)
  const editable = Boolean(onPick)

  useEffect(() => {
    if (!geoapifyKey || !node.current) return
    const startingPoint = initialPoint.current
    const instance = L.map(node.current, { scrollWheelZoom: false, keyboard: editable }).setView(
      startingPoint ? [startingPoint.latitude, startingPoint.longitude] : saudiCenter,
      startingPoint ? 14 : 5,
    )
    instance.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>')
    L.tileLayer(`https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(geoapifyKey)}`, {
      maxZoom: 19,
      attribution: '<a href="https://www.geoapify.com/">Geoapify</a> · © <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).on('tileerror', () => setTileFailed(true)).on('load', (event) => {
      const tiles = event.target.getContainer()?.querySelectorAll('.leaflet-tile-loaded')
      if (tiles?.length) setTileFailed(false)
    }).addTo(instance)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      marker.current = null
    }
  }, [editable])

  useEffect(() => {
    if (!onPick || !map.current) return
    const instance = map.current
    const select = ({ latlng }) => onPick({ latitude: latlng.lat, longitude: latlng.lng })
    instance.on('click', select)
    return () => instance.off('click', select)
  }, [onPick])

  useEffect(() => {
    if (!map.current || !point) return
    const position = [point.latitude, point.longitude]
    if (marker.current) marker.current.setLatLng(position)
    else marker.current = L.marker(position, { icon: pin, keyboard: false, interactive: false }).addTo(map.current)
  }, [point])

  if (!geoapifyKey) return <p className="status-box">The map opens once Geoapify is connected.</p>

  function pickCenter() {
    const center = map.current?.getCenter()
    if (center) onPick({ latitude: center.lat, longitude: center.lng })
  }

  return (
    <div className="map-wrap">
      <div ref={node} className="map-canvas" role="region" aria-label={editable ? 'Choose the listing location' : 'Map of the listing location'} />
      {tileFailed && <p className="map-help" role="status">Map tiles couldn’t load. Reload the page to try again.</p>}
      {editable && <button type="button" className="text-button map-help" onClick={pickCenter}>Place pin at map center</button>}
    </div>
  )
}
