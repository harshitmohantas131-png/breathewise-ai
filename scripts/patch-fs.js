const fs = require("fs");
const path = require("path");

// Propagate patch to all child worker processes spawned by Next.js
const patchScriptPath = path.resolve(__filename).replace(/\\/g, "/");
if (!process.env.NODE_OPTIONS || !process.env.NODE_OPTIONS.includes(patchScriptPath)) {
  process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ""} -r "${patchScriptPath}"`.trim();
}

const origMkdir = fs.mkdir;
const origMkdirSync = fs.mkdirSync;
const origPromisesMkdir = fs.promises?.mkdir;

fs.mkdir = function (p, ...args) {
  const cb = typeof args[args.length - 1] === "function" ? args[args.length - 1] : null;
  if (!cb) {
    return origMkdir.apply(this, [p, ...args]);
  }

  const wrappedCb = (err, result) => {
    if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(p)) {
      return cb(null, p);
    }
    return cb(err, result);
  };

  args[args.length - 1] = wrappedCb;
  return origMkdir.apply(this, [p, ...args]);
};

fs.mkdirSync = function (p, ...args) {
  try {
    return origMkdirSync.apply(this, [p, ...args]);
  } catch (err) {
    if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(p)) {
      return p;
    }
    throw err;
  }
};

if (origPromisesMkdir) {
  fs.promises.mkdir = async function (p, ...args) {
    try {
      return await origPromisesMkdir.apply(this, [p, ...args]);
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(p)) {
        return p;
      }
      throw err;
    }
  };
}

