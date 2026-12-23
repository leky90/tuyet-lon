// Starts MediaPipe inside a worker of the public page. Importing this file also locks the
// worker's fetch, before any of MediaPipe's code runs.
import { guardFetch } from './ownNetwork.js';

                                                        

/** What the page sends first: the address of the program and the bytes of the model. */
                        
               
                    
 

const scope = self                                      ;
scope.fetch = guardFetch(fetch.bind(self), new URL(import.meta.url).origin);

export const loadLibrary = async (wasm        )                                                                                           => ({
  library: (await import(new URL('./vision_bundle.mjs', import.meta.url).href))           ,
  files: { wasmLoaderPath: new URL('./vision_wasm_module_internal.js', import.meta.url).href, wasmBinaryPath: wasm },
});

/** MediaPipe wants timestamps that always rise, even if the clock is too coarse to show it. */
export const risingClock = ()                 => {
  let last = 0;
  return () => (last = Math.max(performance.now(), last + 1));
};
