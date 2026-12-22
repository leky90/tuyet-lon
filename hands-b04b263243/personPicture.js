// The part both person workers share: from a camera frame and a mask to a picture in which the
// room is gone. The untouched frame never leaves the worker.
import { FrameReader,              } from './cameraPixels.js';
import { blurBehind, cutOut, steadyMask } from './cutout.js';

                            
                    
                                                                                           
                
 

                       
                   
                
                 
 

                       
                                                               
                                                                  
 

/** Answers every { frame, blur } with { picture, width, height, ms } or { error }. */
export const servePictures = (scope             , findPerson                                            )       => {
  const reader = new FrameReader(320);
  let steady = new Uint8Array(0);
  scope.onmessage = async ({ data: { frame, blur } }) => {
    const started = performance.now();
    try {
      const picture = await reader.read(frame);
      const mask = await findPerson(picture);
      if (mask.data.length === 0 || mask.data.length !== mask.width * mask.height) throw new Error('Bộ tách nền không trả về mặt nạ.');
      const first = steady.length !== mask.data.length;
      if (first) steady = new Uint8Array(mask.data.length);
      steadyMask(steady, mask.data, first);
      const { width, height } = picture;
      const rgba = new Uint8ClampedArray(picture.data);
      (blur ? blurBehind : cutOut)(rgba, width, height, steady, mask.width, mask.height);
      scope.postMessage({ picture: rgba, width, height, ms: performance.now() - started }, [rgba.buffer]);
    } catch (error) {
      scope.postMessage({ error: error instanceof Error ? error.message : String(error) });
    } finally {
      frame.close();
    }
  };
};
