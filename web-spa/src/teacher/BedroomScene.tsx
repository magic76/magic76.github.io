import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import './bedroomScene.css'

type Item = 'window' | 'lamp' | 'pillow' | 'book'
type SceneProps = { light: boolean; open: boolean; onPick: (item: Item) => void }

function Block({ box, color, detail = '' }: {
  box: [number, number, number, number, number, number]
  color: string
  detail?: string
}) {
  const [left, top, z, width, height, depth] = box
  const style = { left, top, width, height, color, transform: 'translateZ(' + z + 'px)', '--thickness': depth + 'px' }
  return <div className={'br-block ' + detail} style={style}>
    <i /><i /><i />
  </div>
}

const targets: [Item, number, number, number][] = [
  ['window', 86, 1, 88], ['pillow', 83, 34, 38],
  ['lamp', 161, 28, 64], ['book', 120, 157, 10],
]

export default function BedroomScene({ light, open, onPick }: SceneProps) {
  const [angle, setAngle] = useState(35)
  const [zoom, setZoom] = useState(1)
  const drag = useRef({ id: -1, x: 0, angle: 0, moved: false })
  const style = { '--turn': angle + 'deg', '--zoom': zoom } as CSSProperties
  return <div className="br-scene" data-light={light} data-open={open} style={style}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return
      drag.current = { id: e.pointerId, x: e.clientX, angle, moved: false }
    }}
    onPointerMove={e => {
      const d = drag.current
      if (e.pointerId !== d.id || !e.buttons) return
      const dx = e.clientX - d.x
      if (!d.moved && Math.abs(dx) < 5) return
      if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId)
      d.moved = true
      setAngle(Math.max(16, Math.min(60, d.angle + dx * .32)))
    }}
    onPointerUp={() => { drag.current.id = -1 }}
    onPointerCancel={() => { drag.current.id = -1 }}
  >
    <div className="br-model" aria-hidden="true">
      <Block box={[0, 0, -12, 208, 190, 12]} color="#bb886c" detail="br-floor" />
      <div className="br-back">
        <div className="br-sky"><i /><b /><b /></div>
        <div className="br-picture" />
      </div>
      <div className="br-side"><i /><b>☾</b></div>
      <div className="br-rug" />
      <Block box={[38, 10, 0, 90, 120, 15]} color="#be8763" />
      <Block box={[38, 7, 0, 90, 6, 44]} color="#c79474" />
      <Block box={[40, 14, 15, 86, 114, 12]} color="#fff4e0" />
      <Block box={[38, 54, 23, 90, 76, 10]} color="#68bcb6" detail="br-duvet" />
      <Block box={[55, 21, 27, 56, 26, 9]} color="#fff2da" detail="br-pillow" />
      <Block box={[140, 10, 0, 42, 36, 29]} color="#c99477" detail="br-stand" />
      <Block box={[152, 20, 29, 18, 16, 3]} color="#99634d" />
      <Block box={[159, 26, 32, 4, 4, 18]} color="#99634d" />
      <Block box={[148, 16, 50, 26, 24, 19]} color="#ffb276" detail="br-lamp" />
      <Block box={[104, 145, 1, 32, 24, 5]} color="#ff7757" detail="br-book" />
    </div>
    {targets.map(([name, x, y, z]) => {
      const a = angle * Math.PI / 180
      const dx = x - 104
      const dy = y - 95
      const tx = dx * Math.cos(a) - dy * Math.sin(a)
      const ty = (dx * Math.sin(a) + dy * Math.cos(a)) * .574 - z * .819
      return <button type="button" key={name} className="br-hit" aria-label={name}
        aria-pressed={name === 'lamp' ? light : name === 'window' ? open : undefined}
        style={{ transform: 'translate(calc(' + tx * zoom + 'px * var(--fit,1)),calc(' + ty * zoom + 'px * var(--fit,1)))' }}
        onClick={e => { if (!e.detail || !drag.current.moved) onPick(name) }} />
    })}
    <div className="br-controls">
      <button type="button" aria-label="Zoom out" disabled={zoom <= .8} onClick={() => setZoom(Math.max(.8, zoom - .1))}>−</button>
      <button type="button" aria-label="Zoom in" disabled={zoom >= 1.1} onClick={() => setZoom(Math.min(1.1, zoom + .1))}>+</button>
    </div>
  </div>
}
