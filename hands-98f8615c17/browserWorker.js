// Hand tracking inside the browser, for the public page: MediaPipe in a thread of its own.
// The build puts this file next to MediaPipe's. No "@/" imports here, because import maps do
// not reach workers.
                                                              
import { toRawHands } from './landmarks.js';
import { guardFetch } from './ownNetwork.js';

                 
               
                    
 

const scope = self                
                                                                                              
                                       
                      
 ;
scope.fetch = guardFetch(fetch.bind(self), new URL(import.meta.url).origin);

let landmarker                        = null;
let lastTime = 0;

const prepare = async ({ wasm, model }       )                => {
  const { HandLandmarker: Landmarker } = (await import(new URL('./vision_bundle.mjs', import.meta.url).href))                                            ;
  const files = { wasmLoaderPath: new URL('./vision_wasm_module_internal.js', import.meta.url).href, wasmBinaryPath: wasm };
  landmarker = await Landmarker.createFromOptions(files, {
    // The CPU does this in a few milliseconds and leaves the GPU to the mountain.
    baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
};

const track = (frame            )       => {
  const started = performance.now();
  try {
    if (!landmarker) throw new Error('Bộ nhận diện tay chưa sẵn sàng.');
    // Timestamps have to rise, even if the clock is too coarse to show it.
    lastTime = Math.max(started, lastTime + 1);
    const hands = toRawHands(landmarker.detectForVideo(frame, lastTime));
    const spent = performance.now() - started;
    scope.postMessage({ hands, readMs: 0, visionMs: spent, totalMs: spent });
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message : String(error) });
  } finally {
    frame.close();
  }
};

scope.onmessage = ({ data }) => {
  if ('frame' in data) return track(data.frame);
  prepare(data.setup).then(
    () => scope.postMessage({ ready: true }),
    (error) => scope.postMessage({ failed: error instanceof Error ? error.message : String(error) }),
  );
};
