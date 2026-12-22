// Hand tracking inside the browser, for the public page: MediaPipe in a thread of its own.
// The build puts this file next to MediaPipe's. No "@/" imports here, because import maps do
// not reach workers.
                                                              
import { toRawHands } from './landmarks.js';
import { loadLibrary, risingClock,            } from './mediapipe.js';

const scope = self                
                                                                                              
                                       
 ;

let landmarker                        = null;
const now = risingClock();

const prepare = async ({ wasm, model }       )                => {
  const { library, files } = await loadLibrary(wasm);
  landmarker = await library.HandLandmarker.createFromOptions(files, {
    // The CPU does this in a few milliseconds and leaves the GPU to the mountain.
    baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
    runningMode: 'VIDEO',
    // One finger is enough, and looking for a second hand would cost time in every frame.
    numHands: 1,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
};

const track = (frame            )       => {
  const started = performance.now();
  try {
    if (!landmarker) throw new Error('Bộ nhận diện tay chưa sẵn sàng.');
    const hands = toRawHands(landmarker.detectForVideo(frame, now()));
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
