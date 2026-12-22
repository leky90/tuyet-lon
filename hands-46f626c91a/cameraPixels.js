// Reads camera frames as RGBA inside a worker, without a detour through the GPU where possible.
import { yuvToRgba,                   } from './pixels.js';

                          
                                                                 
                
                 
 

export class FrameReader {
  /** Frames are thinned out until they are about this wide. */
                   wanted        ;
          raw = new Uint8Array(0);
          rgba = new Uint8Array(0);
          context                                           = null;
          direct = true;

  constructor(wanted        ) {
    this.wanted = wanted;
  }

  /** The returned pixels are only valid until the next read. */
  async read(frame            )                   {
    if (this.direct) {
      const picture = await this.copyDirectly(frame).catch(() => null);
      if (picture) return picture;
      this.direct = false;
    }
    return this.copyThroughCanvas(frame);
  }

  /**
   * Copies the frame straight from the camera's memory, in the camera's own format. Drawing it to
   * a canvas, or asking for RGBA, would send it through the GPU and back, which takes many times
   * longer while the game is rendering.
   */
          async copyDirectly(frame            )                   {
    if (frame.format !== 'NV12' && frame.format !== 'I420') throw new Error(`unexpected format ${frame.format}`);
    const size = frame.allocationSize();
    if (this.raw.length !== size) this.raw = new Uint8Array(size);
    const planes = await frame.copyTo(this.raw);
    const { width, height } = frame.visibleRect ?? { width: frame.codedWidth, height: frame.codedHeight };
    const step = Math.max(1, Math.round(width / this.wanted));
    const needed = Math.floor(width / step) * Math.floor(height / step) * 4;
    if (this.rgba.length !== needed) this.rgba = new Uint8Array(needed);
    return { data: this.rgba, ...yuvToRgba(this.raw, frame.format                , planes, width, height, step, this.rgba) };
  }

          copyThroughCanvas(frame            )          {
    const width = Math.min(this.wanted, 480);
    const height = Math.round((width * frame.displayHeight) / frame.displayWidth);
    if (this.context?.canvas.height !== height) this.context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
    if (!this.context) throw new Error('Không đọc được khung hình camera.');
    this.context.drawImage(frame, 0, 0, width, height);
    return { data: this.context.getImageData(0, 0, width, height).data, width, height };
  }
}
