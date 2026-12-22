// Colour conversion for camera frames. Cameras deliver YUV; the hand tracker wants RGBA. Doing
// this on the CPU keeps the picture away from the GPU, which is busy drawing the game.

                        
                 
                 
 

                                           

/**
 * Converts a frame to RGBA, keeping every step-th pixel in both directions. Colours are BT.601
 * video range; the tracker does not mind if the camera meant a slightly different standard.
 */
export const yuvToRgba = (
  source            , format              , planes                  , width        , height        , step        , target            ,
)                                    => {
  const [luma, second, third] = planes;
  const outWidth = Math.floor(width / step);
  const outHeight = Math.floor(height / step);
  let at = 0;
  for (let j = 0; j < outHeight; j++) {
    const y = j * step;
    const row = luma.offset + y * luma.stride;
    const half = y >> 1;
    for (let i = 0; i < outWidth; i++) {
      const x = i * step;
      const light = 1.164 * (source[row + x] - 16);
      let u        ;
      let v        ;
      if (format === 'NV12') {
        const pair = second.offset + half * second.stride + (x & ~1);
        u = source[pair] - 128;
        v = source[pair + 1] - 128;
      } else {
        u = source[second.offset + half * second.stride + (x >> 1)] - 128;
        v = source[third.offset + half * third.stride + (x >> 1)] - 128;
      }
      const r = light + 1.596 * v;
      const g = light - 0.813 * v - 0.391 * u;
      const b = light + 2.018 * u;
      target[at] = r < 0 ? 0 : r > 255 ? 255 : r;
      target[at + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      target[at + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      target[at + 3] = 255;
      at += 4;
    }
  }
  return { width: outWidth, height: outHeight };
};
