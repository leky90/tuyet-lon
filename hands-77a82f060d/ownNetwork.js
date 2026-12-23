// MediaPipe keeps pictures on the device but reports usage figures to Google, and has no switch
// for it. This game promises that nothing leaves the computer, so the thread that runs MediaPipe
// can only fetch files that belong to the game. The page's Content Security Policy says the same.

export const guardFetch = (real              , origin        )               =>
  (input, init) => {
    const address = new URL(input instanceof Request ? input.url : String(input), origin);
    // The origin of a blob: address is that of the page that made it.
    const own = (address.protocol === 'https:' || address.protocol === 'http:' || address.protocol === 'blob:') && address.origin === origin;
    return own ? real(input, init) : Promise.reject(new TypeError(`The game sends nothing to ${address.host || address.protocol}`));
  };
