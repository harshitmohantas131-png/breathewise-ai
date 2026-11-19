const fs = require("fs");
const path = require("path");

const patchScriptPath = path.resolve(__filename).replace(/\\/g, "/");
if (!process.env.NODE_OPTIONS || !process.env.NODE_OPTIONS.includes(patchScriptPath)) {
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ""} -r "${patchScriptPath}"`.trim();
}

const origMkdir = fs.mkdir;
const origMkdirSync = fs.mkdirSync;
const origPromisesMkdir = fs.promises?.mkdir;

function isRetryable(err) {
  return (
    err &&
    (err.code === "EPERM" ||
      err.code === "EEXIST" ||
      err.code === "EBUSY" ||
      err.code === "EACCES")
  );
}

fs.mkdir = function (p, ...args) {
  const cb = typeof args[args.length - 1] === "function" ? args[args.length - 1] : null;
  if (!cb) {
    return origMkdir.apply(this, [p, ...args]);
  }

  let attempts = 0;
  const maxAttempts = 5;

  function tryMkdir() {
    origMkdir.call(fs, p, ...args.slice(0, args.length - 1), (err, result) => {
      if (err && isRetryable(err)) {
        if (fs.existsSync(p)) {
          return cb(null, p);
        }
        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(tryMkdir, 50 * attempts);
          return;
        }
      }
      cb(err, result);
    });
  }

  tryMkdir();
};

fs.mkdirSync = function (p, ...args) {
  let attempts = 0;
  const maxAttempts = 5;

  while (true) {
    try {
      return origMkdirSync.apply(this, [p, ...args]);
    } catch (err) {
      if (isRetryable(err)) {
        if (fs.existsSync(p)) {
          return p;
        }
        if (attempts < maxAttempts) {
          attempts++;
          // Sleep synchronously for 50ms
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * attempts);
          continue;
        }
      }
      throw err;
    }
  }
};

if (origPromisesMkdir) {
  fs.promises.mkdir = async function (p, ...args) {
    let attempts = 0;
    const maxAttempts = 5;

    while (true) {
      try {
        return await origPromisesMkdir.apply(this, [p, ...args]);
      } catch (err) {
        if (isRetryable(err)) {
          if (fs.existsSync(p)) {
            return p;
          }
          if (attempts < maxAttempts) {
            attempts++;
            await new Promise((resolve) => setTimeout(resolve, 50 * attempts));
            continue;
          }
        }
        throw err;
      }
    }
  };
}
