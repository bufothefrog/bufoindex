/** Radix Slider measures its thumb with ResizeObserver, which jsdom lacks. */
export class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
