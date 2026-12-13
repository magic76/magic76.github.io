import { useEffect, useRef, useState } from 'react'
import idle from './emmaIdle.mp4'
import lipDetail from './emmaLips.webp'
import teacher from '../../../assets/teacher/teacher-emma.webp'
import illustrated from './emma.webp'
import { createPortrait } from './emmaMesh'

type Props = { tone: number; zh: boolean; level: number; speaking: boolean; listening: boolean; onClose: () => void }

export default function EmmaAvatar(props: Props) {
  const [mode, setMode] = useState<'video' | 'photo' | 'art'>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'photo' : 'video')
  const photo = mode !== 'art'
  const portrait = photo ? teacher : illustrated
  const { zh } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef(props)
  const [active, setActive] = useState(false)
  useEffect(() => { input.current = props }, [props])
  useEffect(() => {
    const node = canvas.current
    if (!node) return
    const video = mode === 'video' ? document.createElement('video') : null
    const image = video ?? new Image()
    let disposed = false, drawn = false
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
      if (video) {
        if (video.readyState < 2) return
        try { model.draw(0,0,0,0,jaw,0,tone) } catch { fallback(); return }
      } else if (reduced.matches) model.draw(0,0,0,0,jaw,0,tone)
      else model.draw(.055*Math.sin(t*1.1), .033*Math.sin(t*1.7)+tilt*.04*Math.sin(t*3.2),
        .023*Math.sin(t*.92)+.065*tilt, 4*Math.sin(t*1.6), jaw, blink,tone)
      if (!drawn) { drawn = true; setActive(true) }
    }
    function stop() {
      cancelAnimationFrame(frame)
      model?.dispose()
      model = undefined
    }
    function fallback() {
      if (disposed) return
      stop()
      setActive(false)
      if (video) setMode('photo')
    }
    node.addEventListener('webglcontextlost', fallback)
    const lips = photo ? new Image() : undefined
    const start = () => {
      const ready = image instanceof HTMLVideoElement ? image.readyState >= 2 : image.naturalWidth
      if (disposed || !ready || (lips && !lips.naturalWidth) || model) return
      try {
        model = createPortrait(node,image,lips)
        if (model) frame = requestAnimationFrame(tick)
        else fallback()
      } catch { fallback() }
    }
    if (lips) {
      lips.onload = start
      lips.onerror = fallback
      lips.src = lipDetail
    }
    // Keep the silent video clock independent of Gemini turns and interruptions.
    if (video) {
      video.muted = true
      video.loop = true
      video.playsInline = true
      video.onplaying = start
      video.onerror = fallback
      video.src = idle
      void video.play().catch(fallback)
    } else {
      image.onload = start
      image.onerror = () => input.current.onClose()
      image.src = portrait
    }
    return () => {
      disposed = true
      if (video) {
        video.onplaying = video.onerror = null
        video.pause()
        video.removeAttribute('src')
        video.load()
      }
      if (lips) lips.onload = lips.onerror = null
      image.onload = image.onerror = null
      node.removeEventListener('webglcontextlost', fallback)
      stop()
    }
  }, [mode, photo, portrait])
  return <div style={{height:'100%', background:'radial-gradient(ellipse at 22% 20%, #fff4df, #d4c2be 52%, #9486a5)'}}>
    {!active && <img src={portrait} alt="" style={{position:'absolute',height:'100%',bottom:0,left:0}}/>}
    <canvas ref={canvas} width={560} height={560} aria-hidden style={{display:'block',height:'100%',aspectRatio:'1'}}/>
    <div className="emma-portrait-modes" style={{position:'absolute',display:'flex',
      borderRadius:22,background:'#20182cd9',padding:3}}>
      {(['video','photo','art'] as const).map((value,i) =>
        <button key={value} type="button" aria-pressed={mode===value}
          onClick={() => { if (mode !== value) { setActive(false); setMode(value) } }}
          style={{background:mode===value ? '#fff' : 'transparent',color:mode===value ? '#241e35' : '#fff',
            padding:'0 9px',borderRadius:18,border:0,height:34,fontSize:12,whiteSpace:'nowrap'}}>
          {(zh ? ['影片','照片','半寫實'] : ['Video','Photo','Art'])[i]}
        </button>)}
    </div>
    <button type="button" aria-label={zh ? '關閉 Emma 人像' : 'Close Emma'} onClick={props.onClose}
      style={{position:'absolute',top:5,right:5,borderRadius:'50%',background:'#20182c99',color:'white',border:0,width:36,height:36,fontSize:22}}>×</button>
  </div>
}
