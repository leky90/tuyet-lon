// Separates the player from the room, on plain pixel arrays. Used inside workers, so no "@/"
// imports. A mask holds 0 for the room and 255 for the person, usually in fewer pixels than
// the picture has.

                                             

/** Below LOW is room, above HIGH is person. Slightly tight, so no rim of the old room remains. */
const LOW = 0.36;
const HIGH = 0.72;

/** Calls use(pixel index, how much of the person is there) for every pixel. */
const eachPixel = (width        , height        , mask            , maskWidth        , maskHeight        , use                                     )       => {
  for (let y = 0; y < height; y++) {
    const v = Math.max(0, Math.min(maskHeight - 1, ((y + 0.5) / height) * maskHeight - 0.5));
    const top = Math.floor(v);
    const below = Math.min(top + 1, maskHeight - 1);
    const fv = v - top;
    for (let x = 0; x < width; x++) {
      const u = Math.max(0, Math.min(maskWidth - 1, ((x + 0.5) / width) * maskWidth - 0.5));
      const left = Math.floor(u);
      const right = Math.min(left + 1, maskWidth - 1);
      const fu = u - left;
      const a = mask[top * maskWidth + left] * (1 - fu) + mask[top * maskWidth + right] * fu;
      const b = mask[below * maskWidth + left] * (1 - fu) + mask[below * maskWidth + right] * fu;
      const t = Math.max(0, Math.min(1, ((a * (1 - fv) + b * fv) / 255 - LOW) / (HIGH - LOW)));
      use((y * width + x) * 4, t * t * (3 - 2 * t));
    }
  }
};

const BLOCK = 10;

/**
 * Average colours of the room and of the person around every spot, in a coarse grid: r, g, b and
 * weight per block. weights gives how much of each pixel counts.
 */
const averageColours = (rgba        , width        , height        , weights                       )                                                        => {
  const columns = Math.ceil(width / BLOCK) + 1;
  const rows = Math.ceil(height / BLOCK) + 1;
  let grid = new Float32Array(columns * rows * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const weight = weights(i);
      const b = (Math.floor(y / BLOCK) * columns + Math.floor(x / BLOCK)) * 4;
      for (let c = 0; c < 3; c++) grid[b + c] += rgba[i * 4 + c] * weight;
      grid[b + 3] += weight;
    }
  }
  // Two rounds of spreading turn the blocks into a smooth blur and fill those without any weight.
  for (let round = 0; round < 2; round++) {
    const next = new Float32Array(grid.length);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const from = (Math.min(rows - 1, Math.max(0, y + dy)) * columns + Math.min(columns - 1, Math.max(0, x + dx))) * 4;
            for (let c = 0; c < 4; c++) next[(y * columns + x) * 4 + c] += grid[from + c];
          }
        }
      }
    }
    grid = next;
  }
  for (let i = 0; i < columns * rows; i++) for (let c = 0; c < 3; c++) grid[i * 4 + c] /= Math.max(grid[i * 4 + 3], 1e-6);
  return { grid, columns, rows };
};

const distance = (r        , g        , b        , grid              , at        )         => Math.hypot(r - grid[at], g - grid[at + 1], b - grid[at + 2]);

/** Person and room must differ at least this much nearby before colour is allowed to decide. */
const CLEARLY_DIFFERENT = 60;
const LIKE_THE_ROOM = 34;
const UNLIKE_THE_ROOM = 84;

/**
 * How much of the person is in every pixel. Masks are coarse and swallow the gaps between
 * fingers, so near the edge a pixel that has the colour of the room next to it is taken out.
 */
const findShares = (rgba        , width        , height        , mask            , maskWidth        , maskHeight        )               => {
  const shares = new Float32Array(width * height);
  eachPixel(width, height, mask, maskWidth, maskHeight, (at, share) => (shares[at / 4] = share));
  const room = averageColours(rgba, width, height, (i) => 1 - shares[i]);
  const person = averageColours(rgba, width, height, (i) => shares[i]);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (shares[i] === 0) continue;
      const b = (Math.floor(y / BLOCK) * room.columns + Math.floor(x / BLOCK)) * 4;
      // Weights are pixels per neighbourhood: no room nearby means this is deep inside the person.
      if (room.grid[b + 3] < 5) continue;
      if (distance(person.grid[b], person.grid[b + 1], person.grid[b + 2], room.grid, b) < CLEARLY_DIFFERENT) continue;
      const far = distance(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], room.grid, b);
      const t = Math.max(0, Math.min(1, (far - LIKE_THE_ROOM) / (UNLIKE_THE_ROOM - LIKE_THE_ROOM)));
      shares[i] *= t * t * (3 - 2 * t);
    }
  }
  return shares;
};

/** Makes the room transparent. Fully hidden pixels are erased, not just hidden. */
export const cutOut = (rgba        , width        , height        , mask            , maskWidth        , maskHeight        )       => {
  const shares = findShares(rgba, width, height, mask, maskWidth, maskHeight);
  for (let i = 0; i < shares.length; i++) {
    if (shares[i] < 0.004) rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = rgba[i * 4 + 3] = 0;
    else rgba[i * 4 + 3] = shares[i] * 255;
  }
};

/** Replaces the room with a heavy blur of itself. The person does not smear into it. */
export const blurBehind = (rgba        , width        , height        , mask            , maskWidth        , maskHeight        )       => {
  const shares = findShares(rgba, width, height, mask, maskWidth, maskHeight);
  const { grid, columns } = averageColours(rgba, width, height, (i) => 1.0005 - shares[i]);
  for (let y = 0; y < height; y++) {
    const v = Math.max(0, y / BLOCK - 0.5);
    const top = Math.floor(v);
    const fv = v - top;
    for (let x = 0; x < width; x++) {
      const u = Math.max(0, x / BLOCK - 0.5);
      const left = Math.floor(u);
      const fu = u - left;
      const i = y * width + x;
      const b = (top * columns + left) * 4;
      const under = b + columns * 4;
      for (let c = 0; c < 3; c++) {
        const soft = (grid[b + c] * (1 - fu) + grid[b + 4 + c] * fu) * (1 - fv) + (grid[under + c] * (1 - fu) + grid[under + 4 + c] * fu) * fv;
        rgba[i * 4 + c] = rgba[i * 4 + c] * shares[i] + soft * (1 - shares[i]);
      }
      rgba[i * 4 + 3] = 255;
    }
  }
};

/** Eases the mask from frame to frame, because its edge trembles even when nobody moves. */
export const steadyMask = (steady            , fresh            , first         )       => {
  for (let i = 0; i < steady.length; i++) steady[i] = first ? fresh[i] : steady[i] + (fresh[i] - steady[i]) * 0.55;
};
