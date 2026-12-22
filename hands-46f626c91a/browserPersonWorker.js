// Separates the player from the room inside the browser, for the public page. A second copy of
// MediaPipe in a thread of its own, so it never delays the steering.
                                                              
import { loadLibrary, risingClock,            } from './mediapipe.js';
import { servePictures,           } from './personPicture.js';

const scope = self                                                                                                                                     ;
const now = risingClock();

const maskOf = (segmenter                , picture           )       => {
  const result = segmenter.segmentForVideo(picture, now());
  try {
    // One mask means "person"; with one mask per class the person comes last.
    const mask = result.confidenceMasks?.at(-1);
    if (!mask) throw new Error('Bộ tách nền không trả về mặt nạ.');
    const shares = mask.getAsFloat32Array();
    const data = new Uint8Array(shares.length);
    for (let i = 0; i < shares.length; i++) data[i] = shares[i] * 255;
    return { data, width: mask.width, height: mask.height };
  } finally {
    result.close();
  }
};

const prepare = async ({ wasm, model }       )                => {
  const { library, files } = await loadLibrary(wasm);
  const segmenter = await library.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
    runningMode: 'VIDEO',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  // From here on the worker answers camera frames.
  servePictures(scope, ({ data, width, height }) => maskOf(segmenter, new ImageData(new Uint8ClampedArray(data), width, height)));
};

scope.onmessage = ({ data }                                ) => {
  prepare(data.setup).then(
    () => scope.postMessage({ ready: true }),
    (error) => scope.postMessage({ failed: error instanceof Error ? error.message : String(error) }),
  );
};
