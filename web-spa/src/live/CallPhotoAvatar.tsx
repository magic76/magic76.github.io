import {useEffect,useRef,useState} from 'react'
import {createPortrait} from './photoMesh'
import type {PhotoCalibration} from './callPhotoCalibration'

type Props = {photo:string;calibration:PhotoCalibration;level:number;tone:number;speaking:boolean;listening:boolean}
export default function CallPhotoAvatar(props:Props) {
  const {photo,calibration} = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef(props)
  const [active,setActive] = useState(false)
  useEffect(()=>{input.current=props},[props])
  useEffect(()=>{
    const node=canvas.current
    if(!node)return
    const image=new Image(),lips=new Image()
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
    let disposed=false,failed=false,drawn=false
    let model:ReturnType<typeof createPortrait>
    let frame=0,last=0,jaw=0,tone=.5,tilt=0,blinkAt=performance.now()+1900
    function stop(){
      cancelAnimationFrame(frame)
      model?.dispose()
      model=undefined
    }
    function fallback(){
      if(disposed)return
      failed=true
      stop()
      setActive(false)
    }
    function tick(now:number){
      if(!model||disposed||failed)return
      frame=requestAnimationFrame(tick)
      if(now-last<32)return
      last=now
      const {speaking,listening,level}=input.current
      jaw+=((speaking?Math.min(1,Math.sqrt(level)*1.1):0)-jaw)*.55
      tone+=(input.current.tone-tone)*.48
      tilt+=((listening?1:0)-tilt)*.075
      const t=now/1000
      const blink=Math.max(0,1-Math.abs(now-blinkAt)/108)
      if(now>blinkAt+125)blinkAt=now+2650+Math.random()*2700
      try{
        if(reduced.matches)model.draw(0,0,0,0,jaw,0,tone)
        else model.draw(.055*Math.sin(t*1.1),.033*Math.sin(t*1.7)+tilt*.04*Math.sin(t*3.2),
          .023*Math.sin(t*.92)+.065*tilt,4*Math.sin(t*1.6),jaw,blink,tone)
      }catch{fallback();return}
      if(!drawn){drawn=true;setActive(true)}
    }
    const start=()=>{
      if(disposed||failed||!image.naturalWidth||!lips.naturalWidth||model)return
      try{
        model=createPortrait(node,image,lips,calibration.vertex)
        if(model)frame=requestAnimationFrame(tick)
        else fallback()
      }catch{fallback()}
    }
    node.addEventListener('webglcontextlost',fallback)
    image.onload=lips.onload=start
    image.onerror=lips.onerror=fallback
    lips.src=calibration.lips
    image.src=photo
    return()=>{
      disposed=true
      image.onload=image.onerror=lips.onload=lips.onerror=null
      node.removeEventListener('webglcontextlost',fallback)
      stop()
    }
  },[photo,calibration])
  // The parent photo remains visible until the first successful draw.
  return <canvas ref={canvas} width={560} height={560} aria-hidden className="call-photo-canvas" style={{visibility:active?'visible':'hidden'}}/>
}
