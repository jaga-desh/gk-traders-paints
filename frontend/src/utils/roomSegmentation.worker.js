import { setBackend, tensor4d, tidy } from '@tensorflow/tfjs-core'
import { loadGraphModel } from '@tensorflow/tfjs-converter'
import { setWasmPaths, setThreadsCount } from '@tensorflow/tfjs-backend-wasm'
import plain from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url'
import simd from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url'
import threaded from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url'

setWasmPaths({
  'tfjs-backend-wasm.wasm': plain,
  'tfjs-backend-wasm-simd.wasm': simd,
  'tfjs-backend-wasm-threaded-simd.wasm': threaded
})
setThreadsCount(1)

self.onmessage = async ({ data: { width, height, data } }) => {
  let model
  let labels
  try {
    if (!await setBackend('wasm')) throw new Error('WebAssembly unavailable')
    model = await loadGraphModel(new URL('/models/deeplab-ade20k/model.json', self.location.origin).href)
    self.postMessage({ status: 'detecting' })
    const rgb = new Int32Array(width * height * 3)
    for (let i = 0, j = 0; i < data.length; i += 4) {
      rgb[j++] = data[i]
      rgb[j++] = data[i + 1]
      rgb[j++] = data[i + 2]
    }
    labels = tidy(() => model.execute(tensor4d(rgb, [1, height, width, 3], 'int32')))
    if (labels.size !== width * height) throw new Error('Unexpected segmentation dimensions')
    // The TensorFlow DeepLab ADE20K label list starts with background (0), wall (1).
    const mask = Uint8Array.from(await labels.data(), label => Number(label === 1))
    self.postMessage({ mask, width, height }, [mask.buffer])
  } catch (error) {
    if (import.meta.env.DEV) console.warn('Local wall model:', error.message)
    self.postMessage({ status: 'unavailable' })
  } finally {
    labels?.dispose()
    model?.dispose()
  }
}
