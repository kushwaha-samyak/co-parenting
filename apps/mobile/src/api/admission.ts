type Release = () => void;
type Waiting = { grant: () => void; abort: () => void; signal: AbortSignal };
let active = 0;
const waiting: Waiting[] = [];

function reserve(): Release {
  active++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    active--;
    const next = waiting.shift();
    if (next) {
      next.signal.removeEventListener("abort", next.abort);
      next.grant();
    }
  };
}

// Two in-flight requests per device fit the bounded development API capacity.
export function admitRequest(signal: AbortSignal): Release | Promise<Release> {
  if (signal.aborted) throw new Error("Request cancelled.");
  if (active < 2) return reserve();
  if (waiting.length >= 16) throw new Error("The app is busy. Please retry shortly.");
  return new Promise((resolve, reject) => {
    const entry: Waiting = {
      signal,
      grant: () => resolve(reserve()),
      abort: () => {
        const index = waiting.indexOf(entry);
        if (index >= 0) waiting.splice(index, 1);
        signal.removeEventListener("abort", entry.abort);
        reject(new Error("Request cancelled."));
      },
    };
    waiting.push(entry);
    signal.addEventListener("abort", entry.abort, { once: true });
  });
}
