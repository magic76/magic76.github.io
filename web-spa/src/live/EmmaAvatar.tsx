import { useEffect, useRef, useState } from 'react'
import lipDetail from './emmaLips.webp'
import teacher from '../../../assets/teacher/teacher-emma.webp'
import illustrated from './emma.webp'
import { createPortrait } from './emmaMesh'

type Props = { tone: number; zh: boolean; level: number; speaking: boolean; listening: boolean; onClose: () => void }

export default function EmmaAvatar(props: Props) {
  const [photo, setPhoto] = useState(true)
  const portrait = photo ? teacher : illustrated
  const { zh } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef(props)
  const [active, setActive] = useState(false)
  useEffect(() => { input.current = props }, [props])
  useEffect(() => {
    const node = canvas.current
    if (!node) return
    const image = new Image()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let model: ReturnType<typeof createPortrait>
    let frame = 0, last = 0, jaw = 0, tone = .5, tilt = 0, blinkAt = performance.now()+1900
    function tick(now: number) {
      if (!model) return
      frame = requestAnimationFrame(tick)
      if (now-last < 32) return
      last = now
      const { speaking, listening, level } = input.current
      jaw += ((speaking ? Math.min(1, Math.sqrt(level)*1.1) : 0)-jaw)*0.55
      tone += (input.current.tone-tone)*.48
      tilt += ((listening ? 1 : 0)-tilt)*0.075
      const t = now / 1000
      const blink = Math.max(0,1-Math.abs(now-blinkAt)/108)
      if (now > blinkAt+125) blinkAt = now+2650+Math.random()*2700
      if (reduced.matches) model.draw(0,0,0,0,jaw,0,tone)
      else model.draw(.055*Math.sin(t*1.1), .033*Math.sin(t*1.7)+tilt*.04*Math.sin(t*3.2),
        .023*Math.sin(t*.92)+.065*tilt, 4*Math.sin(t*1.6), jaw, blink,tone)
    }
    function stop() {
      cancelAnimationFrame(frame)
      model?.dispose()
      model = undefined
    }
    function fallback() { stop(); setActive(false) }
    node.addEventListener('webglcontextlost', fallback)
    const lips = photo ? new Image() : undefined
    const start = () => {
      if (!image.naturalWidth || (lips && !lips.naturalWidth) || model) return
      try {
        model = createPortrait(node,image,lips)
        if (model) { setActive(true); frame = requestAnimationFrame(tick) }
      } catch { fallback() }
    }
    if (lips) {
      lips.onload = start
      lips.onerror = fallback
      lips.src = lipDetail
    }
    image.onload = start
    image.onerror = () => input.current.onClose()
    image.src = portrait
    return () => {
      if (lips) lips.onload = lips.onerror = null
      image.onload = image.onerror = null
      node.removeEventListener('webglcontextlost', fallback)
      stop()
    }
  }, [photo, portrait])
  return <div style={{height:'100%', background:'radial-gradient(ellipse at 22% 20%, #fff4df, #d4c2be 52%, #9486a5)'}}>
    {!active && <img src={portrait} alt="" style={{position:'absolute',width:'100%',bottom:0}}/>}
    <canvas ref={canvas} width={560} height={560} aria-hidden style={{display:'block',width:'100%',height:'100%'}}/>
    <button type="button" onClick={() => { setActive(false); setPhoto(v => !v) }}
      style={{position:'absolute',bottom:8,left:8,borderRadius:20,background:'#20182cc9',color:'white',border:0,padding:'0 13px',height:36,fontSize:13}}>
      {photo ? (zh ? '切換半寫實' : 'Show stylized') : (zh ? '切換真人' : 'Show photo')}
    </button>
    <button type="button" aria-label={zh ? '關閉 Emma 人像' : 'Close Emma'} onClick={props.onClose}
      style={{position:'absolute',top:5,right:5,borderRadius:'50%',background:'#20182c99',color:'white',border:0,width:36,height:36,fontSize:22}}>×</button>
  </div>
}
