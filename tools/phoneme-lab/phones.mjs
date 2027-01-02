// Only diagnose the onset of a supported minimal pair with an intact rhyme.
export const pairs = [
  ['think', 'sink', 'θ', 's', 'ɪŋk'],
  ['thin', 'sin', 'θ', 's', 'ɪn'],
  ['thick', 'sick', 'θ', 's', 'ɪk'],
  ['right', 'light', 'ɹ', 'l', 'aɪt'],
  ['vest', 'west', 'v', 'w', 'ɛst'],
]
// Keep the original ten-word corpus fixed; the guided lesson can use more
// pairs without pretending new words have recorded calibration fixtures.
export const practicePairs = [
  ...pairs,
  ['thumb','sum','θ','s','ʌm'],
  ['theme','seem','θ','s','im'],
  ['thigh','sigh','θ','s','aɪ'],
  ['rake','lake','ɹ','l','eɪk'],
  ['rice','lice','ɹ','l','aɪs'],
  ['rip','lip','ɹ','l','ɪp'],
  ['red','led','ɹ','l','ɛd'],
  ['vine','wine','v','w','aɪn'],
  ['veil','wail','v','w','eɪl'],
  ['vent','went','v','w','ɛnt'],
]
export const pairEndings={'ɪŋk':['ɪ','ŋ','k'],'ɪn':['ɪ','n'],'ɪk':['ɪ','k'],'aɪt':['aɪ','t'],'ɛst':['ɛ','s','t'],'ʌm':['ʌ','m'],'im':['i','m'],'aɪ':['aɪ'],'eɪk':['eɪ','k'],'aɪs':['aɪ','s'],'ɪp':['ɪ','p'],'ɛd':['ɛ','d'],'aɪn':['aɪ','n'],'eɪl':['eɪ','l'],'ɛnt':['ɛ','n','t']}
const normalize = phone => String(phone).replaceAll('ː', '').replace(/^r$/, 'ɹ').replace(/^ɫ$/, 'l')

export function judge({ phones, confidence, reliable }, word) {
  const pair = practicePairs.find(([a,b]) => word === a || word === b)
  const unknown = 'uncertain'
  if (!pair || reliable === false || !phones?.length || phones.length !== confidence?.length) return unknown
  if (confidence.some(x => !Number.isFinite(x) || x < 0 || x > 1) || confidence[0] < 0.8) return unknown
  const [a,,left,right,rhyme] = pair
  if (phones.slice(1).map(normalize).join('') !== rhyme) return unknown
  const onset = normalize(phones[0])
  if (onset !== left && onset !== right) return unknown
  return onset === (a === word ? left : right) ? 'match' : 'contrast'
}

export function input(pcm) {
  if (pcm.length < 3200 || pcm.length > 64000) throw Error('請錄製 0.2 到 4 秒的語音')
  let mean = 0, clipped = 0
  const x = Float32Array.from(pcm, sample => sample / 32768)
  for (const v of x) {
    mean += v
    if (Math.abs(v) > 0.999) clipped++
  }
  mean /= x.length
  let sum = 0
  for (const v of x) sum += (v-mean)**2
  const variance = sum / x.length
  if (variance < 1e-6 || clipped > x.length * 0.05) throw Error('音量過低或爆音，請重錄')
  const std = Math.sqrt(variance + 1e-7)
  return x.map(v => (v-mean)/std)
}

export function decode(logits, vocab) {
  const width = vocab.length
  if (!width || !logits.length || logits.length % width) throw Error('音素表與模型不符')
  const phones = [], confidence = []
  let last = -1
  for (let i=0; i<logits.length; i+=width) {
    let best = 0, sum = 0
    for (let j=1; j<width; j++) if (logits[i+j] > logits[i+best]) best = j
    const token = vocab[best]
    if (!token.startsWith('<')) {
      for (let j=0; j<width; j++) sum += Math.exp(logits[i+j] - logits[i+best])
      if (best !== last) {
        phones.push(token)
        confidence.push(1 / sum)
      } else confidence[confidence.length-1] = Math.max(confidence.at(-1), 1 / sum)
    }
    last = best
  }
  return {phones, confidence}
}

// Diagnostic on whole utterances. Agreement with the annotation is measured separately.
export function onset({phones,confidence}, target) {
  const heard = normalize(phones[0] || '')
  if (!heard || !(confidence[0] >= 0.8)) return 'uncertain'
  return heard === target ? 'match' : 'contrast'
}
