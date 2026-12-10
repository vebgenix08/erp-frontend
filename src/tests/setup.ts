import "@testing-library/jest-dom/vitest";

// jsdom does not implement the Pointer Capture APIs that Radix components
// call during userEvent pointer interactions. Keep these as harmless DOM
// shims so dropdown interaction tests exercise the actual components.
Object.defineProperties(HTMLElement.prototype, {
  scrollIntoView: {
    configurable: true,
    value: () => undefined,
  },
  hasPointerCapture: {
    configurable: true,
    value: () => false,
  },
  setPointerCapture: {
    configurable: true,
    value: () => undefined,
  },
  releasePointerCapture: {
    configurable: true,
    value: () => undefined,
  },
});
