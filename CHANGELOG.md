# Changelog

## 2.0.0

### Breaking changes
- **TypeScript types.** The hooks used to return `unknown[]`. They now return a typed tuple
  `[data, postData, error]` and take optional generics for the messages sent and received,
  e.g. `useWebWorkerFromUrl<number, number>(url)`. Code that relied on everything being
  `unknown` (or casting it) may need small changes.
- **Package entry points.** The package now has an `exports` map. Only the main entry
  (`react-webworker-hook`) and `react-webworker-hook/package.json` can be imported;
  deep imports such as `react-webworker-hook/lib/index.js` no longer work.
- **Peer dependency.** `react >=16.8.0` is now declared correctly (the old
  `peerdependencies` key was misspelled and ignored by npm). `react-dom` is no longer required.

### Added
- CommonJS build, so the package works with `require` as well as `import`.
- `postData` accepts an optional transfer list, e.g. `postData(buffer, [buffer])`.
- `useWebWorker` accepts a `script` option.
- `messageerror` events are reported as errors.

### Fixed
- Workers created from a url or script were never terminated, leaking a worker thread on
  every unmount and url change. They are now terminated. Workers you pass in yourself are
  still left running.
- `useWebWorkerFromScript` leaked its blob URL, reported a "missing worker" error on the
  first render, and could use an already-revoked URL under React StrictMode.
- Worker errors were lost when the browser gave no error object (script load failures,
  cross-origin scripts). The event message is now used instead.
- `postData` now keeps the same identity across renders.
- The published `lib/` was out of date with the source.

## 1.0.0

- Initial stable release.
