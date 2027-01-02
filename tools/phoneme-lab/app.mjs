import {pairs, judge, onset, input} from './phones.mjs'

const el = id => document.getElementById(id)
const engine = el('engine'), word = el('word'), record = el('record')
const names = {B:'B · OpenPronounce', compact:'C · 123 MB', large:'C · 318 MB'}
const labels = {match:'符合目標音', contrast:'較像對比音', uncertain:'證據不足，暫不判定'}
const report = []
let worker, loaded, recorder, timer, cancelled = false
for (const pair of pairs) for (const w of pair.slice(0,2)) word.add(new Option(w, w))

function selection() {
  if (engine.value === 'all') return ['B','compact','large']
  if (engine.value === 'both') return ['B','compact']
  return [engine.value]
}
function privacy() {
  el('privacy').textContent = selection().includes('B')
    ? '會將音訊送到這台電腦的 B 服務處理，不存檔。'
    : '音訊只在瀏覽器處理。模型會在首次測試時從本機載入。'
}
function release() {
  worker?.terminate()
  worker = loaded = null
}
privacy()
function clearResults() {
  el('results').replaceChildren()
  report.length = 0
  el('save').disabled = true
  el('status').textContent = '只唸一個字，最長 4 秒。'
}
engine.onchange = () => {release(); privacy(); clearResults()}
word.onchange = clearResults
el('cancel').onclick = () => {
  cancelled = true
  el('status').textContent = '本題處理後停止…'
}
function busy(on) {
  document.querySelectorAll('button,select,input').forEach(item => {item.disabled = on})
  el('save').disabled = on || !report.length
}
function show(message) {
  const row = document.createElement('article')
  row.textContent = message
  el('results').append(row)
}
async function get(path) {
  const response = await fetch(path)
  if (!response.ok) throw Error('找不到測試資料，請先執行 prepare.py 或 corpus.py。')
  return response
}
async function audio(blob) {
  if (blob.size > 4*1024*1024) throw Error('請使用小於 4 MB 的短錄音')
  const buffer = await new OfflineAudioContext(1,1,16000).decodeAudioData(await blob.arrayBuffer())
  if (buffer.length > 64000) throw Error('請選擇 4 秒內的錄音')
  const mono = new Float32Array(buffer.length)
  for (let i=0; i<buffer.numberOfChannels; i++) {
    const channel = buffer.getChannelData(i)
    for (let j=0; j<channel.length; j++) mono[j] += channel[j] / buffer.numberOfChannels
  }
  return Int16Array.from(mono, v => Math.round(Math.max(-1,Math.min(1,v))*32767))
}

async function infer(size, pcm, target) {
  if (size === 'B') {
    const response = await fetch('/analyse/'+target, {
      method:'POST', headers:{'Content-Type':'application/octet-stream'}, body:pcm,
      signal:AbortSignal.timeout(90000)
    })
    if (!response.ok) throw Error('B 服務失敗，請確認模型和 Python 環境。HTTP '+response.status)
    return response.json()
  }
  if (loaded !== size) {
    release()
    worker = new Worker('./worker.mjs', {type:'module'})
    loaded = size
  }
  return new Promise((resolve,reject) => {
    const timeout = setTimeout(() => fail('推論逾時'),90000)
    function fail(reason) {
      clearTimeout(timeout)
      release()
      reject(Error(reason))
    }
    worker.onerror = e => fail(e.message || '無法啟動瀏覽器模型')
    worker.onmessage = ({data}) => {
      clearTimeout(timeout)
      if (data.error) fail(data.error)
      else resolve(data)
    }
    worker.postMessage({size,pcm})
  })
}

async function samples(mode, blob) {
  if (mode === 'corpus') {
    const rows = await (await get('/cases.json')).json()
    for (const row of rows) row.pcm = new Int16Array(await (await get('/'+row.index+'.pcm')).arrayBuffer())
    return rows
  }
  if (mode === 'pairs') {
    const rows = []
    for (const [a,b] of pairs) for (const actual of [a,b]) {
      const pcm = await audio(await (await get('/'+actual+'.ogg')).blob())
      for (const target of [a,b]) rows.push({pcm,actual,target})
    }
    return rows
  }
  return [{target:word.value,pcm:await audio(blob)}]
}

async function run(mode, blob) {
  busy(true)
  cancelled = false
  report.length = 0
  el('cancel').hidden = mode === 'single'
  el('cancel').disabled = false
  el('results').replaceChildren()
  el('status').textContent = '準備音訊中…'
  try {
    const rows = await samples(mode, blob)
    let failed = false
    for (const size of selection()) {
      if (cancelled) break
      const outcomes = []
      let previous, prediction
      try {
        for (const {pcm,...sample} of rows) {
          if (cancelled) break
          el('status').textContent = names[size]+'　'+(outcomes.length+1)+' / '+rows.length+'　處理中…'
          input(pcm)
          const start = performance.now()
          // C never sees the target. Reuse the same prediction for the opposite prompt.
          const reused = size !== 'B' && previous === pcm
          if (!reused) prediction = await infer(size, pcm, mode === 'corpus' ? 'blind' : sample.target)
          previous = pcm
          const raw = prediction
          const ms = reused ? null : Math.round(performance.now()-start)
          const decision = mode === 'corpus' ? onset(raw,sample.target) : judge(raw,sample.target)
          const result = {mode,size,...sample,...raw,ms,decision}
          report.push(result)
          outcomes.push(result)
          if (mode === 'single') {
            const native = size === 'B' ? '\n原始整字判斷　'+(raw.flagged?'有標記':'未標記') : ''
            show(names[size]+'　'+ms+' ms\n聽到　/'+raw.phones.join(' ')+'/\n'+labels[decision]+native)
          }
        }
        if (mode !== 'single') {
          const controls = outcomes.filter(r => r.actual === r.target)
          const errors = outcomes.filter(r => r.actual !== r.target)
          const count = (list,d) => list.filter(r => r.decision === d).length
          show(names[size]+'\n替音有抓到 '+count(errors,'contrast')+'/'+errors.length+
            '　正確音被標錯 '+count(controls,'contrast')+'/'+controls.length+
            '\n未判定 '+count(outcomes,'uncertain')+'/'+outcomes.length)
        }
      } catch (e) {
        failed = true
        show(names[size]+'　'+e.message)
      }
    }
    el('status').textContent = cancelled ? '已停止，可匯出已完成的結果。' : failed ? '有測試未完成，請查看下方說明。' : '測試完成。首次推論時間包含載入。'
  } catch (e) {
    el('status').textContent = e.message
  } finally { el('cancel').hidden = true; busy(false) }
}

function stop() {
  clearTimeout(timer)
  if (recorder?.state === 'recording') recorder.stop()
  recorder?.stream.getTracks().forEach(track => track.stop())
  record.classList.remove('active')
  record.textContent = '開始錄音'
  record.disabled = true
}
record.onclick = async () => {
  if (recorder?.state === 'recording') return stop()
  busy(true)
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio:true})
    recorder = new MediaRecorder(stream)
    const chunks = []
    recorder.ondataavailable = e => chunks.push(e.data)
    recorder.onstop = () => {
      stop()
      run('single',new Blob(chunks,{type:recorder.mimeType}))
    }
    recorder.start()
    record.disabled = false
    record.classList.add('active')
    record.textContent = '結束並比對'
    el('status').textContent = '錄音中…'
    timer = setTimeout(stop,3700)
  } catch {
    stream?.getTracks().forEach(track => track.stop())
    el('status').textContent = '無法錄音，請確認麥克風權限或選擇錄音檔。'
    busy(false)
  }
}
window.onpagehide = () => {
  cancelled = true
  if (recorder) recorder.onstop = null
  stop()
  release()
}
window.onpageshow = e => { if (e.persisted) busy(false) }
el('pairs').onclick = () => run('pairs')
el('corpus').onclick = () => run('corpus')
el('upload').onclick = () => el('file').click()
el('file').onchange = e => {
  const blob = e.target.files[0]
  e.target.value = ''
  if (blob) run('single',blob)
}
el('save').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report)],{type:'application/json'}))
  link.download = 'koolo-phonemes.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href),1000)
}
