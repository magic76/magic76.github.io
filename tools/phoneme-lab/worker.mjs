import * as ort from './ort.wasm.min.mjs'
import {input, decode} from './phones.mjs'

ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = new URL('/', self.location).href
let session, vocab
self.onmessage = async ({data: {pcm, size}}) => {
  try {
    if (!session) {
      const tokens = await (await fetch('/vocab.json')).json()
      vocab = Object.keys(tokens).sort((a,b) => tokens[a] - tokens[b])
      session = await ort.InferenceSession.create('/'+size+'.onnx', {executionProviders:['wasm']})
    }
    const x = input(pcm)
    const {logits} = await session.run({input_values: new ort.Tensor('float32', x, [1,x.length])}, ['logits'])
    if (logits.dims.at(-1) !== vocab.length) throw Error('音素數量不符')
    self.postMessage(decode(logits.data, vocab))
  } catch (error) {
    self.postMessage({error:String(error)})
  }
}
