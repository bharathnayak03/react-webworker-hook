import { StrictMode } from 'react';
import {
  describe, it, expect, beforeEach, afterEach, vi,
} from 'vitest';
import { renderHook, act } from '@testing-library/react';
import useWebWorker, {
  useWebWorkerFromUrl,
  useWebWorkerFromScript,
  useWebWorkerFromWorker,
} from '../src/index';

class MockWorker extends EventTarget {
  static instances: MockWorker[] = [];

  url: string;

  terminated = false;

  posted: unknown[] = [];

  constructor(url: string) {
    super();
    this.url = url;
    MockWorker.instances.push(this);
  }

  postMessage(data: unknown) {
    this.posted.push(data);
  }

  terminate() {
    this.terminated = true;
  }

  emitMessage(data: unknown) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }

  emitError(init: ErrorEventInit) {
    this.dispatchEvent(new ErrorEvent('error', init));
  }
}

const asWorker = (w: MockWorker) => w as unknown as Worker;

let revokeObjectURL: ReturnType<typeof vi.fn<(url: string) => void>>;

beforeEach(() => {
  MockWorker.instances = [];
  vi.stubGlobal('Worker', MockWorker);
  let n = 0;
  URL.createObjectURL = vi.fn(() => `blob:mock-${n += 1}`);
  revokeObjectURL = vi.fn<(url: string) => void>();
  URL.revokeObjectURL = revokeObjectURL;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useWebWorkerFromUrl', () => {
  it('creates a worker and exposes messages as data', () => {
    const { result } = renderHook(() => useWebWorkerFromUrl<number, number>('/w.js'));
    const [worker] = MockWorker.instances;
    expect(worker.url).toBe('/w.js');

    act(() => result.current[1](5));
    expect(worker.posted).toEqual([5]);

    act(() => worker.emitMessage(42));
    expect(result.current[0]).toBe(42);
    expect(result.current[2]).toBeUndefined();
  });

  it('terminates the worker on unmount', () => {
    const { unmount } = renderHook(() => useWebWorkerFromUrl('/w.js'));
    const [worker] = MockWorker.instances;
    unmount();
    expect(worker.terminated).toBe(true);
  });

  it('terminates the old worker when the url changes', () => {
    const { rerender } = renderHook(({ url }) => useWebWorkerFromUrl(url), {
      initialProps: { url: '/a.js' },
    });
    rerender({ url: '/b.js' });
    const [a, b] = MockWorker.instances;
    expect(a.terminated).toBe(true);
    expect(b.url).toBe('/b.js');
    expect(b.terminated).toBe(false);
  });

  it('leaves no live workers behind in StrictMode', () => {
    const { unmount } = renderHook(() => useWebWorkerFromUrl('/w.js'), { wrapper: StrictMode });
    const live = MockWorker.instances.filter((w) => !w.terminated);
    expect(live).toHaveLength(1);
    unmount();
    expect(MockWorker.instances.every((w) => w.terminated)).toBe(true);
  });

  it('keeps postData stable across renders', () => {
    const { result, rerender } = renderHook(() => useWebWorkerFromUrl('/w.js'));
    const first = result.current[1];
    act(() => MockWorker.instances[0].emitMessage(1));
    rerender();
    expect(result.current[1]).toBe(first);
  });
});

describe('errors', () => {
  it('reports the thrown error', () => {
    const { result } = renderHook(() => useWebWorkerFromUrl('/w.js'));
    const err = new Error('boom');
    act(() => MockWorker.instances[0].emitError({ error: err, message: 'boom' }));
    expect(result.current[2]).toBe(err);
  });

  it('falls back to the message when ErrorEvent.error is null', () => {
    const { result } = renderHook(() => useWebWorkerFromUrl('/w.js'));
    act(() => MockWorker.instances[0].emitError({ message: 'failed to load' }));
    expect(result.current[2]).toBeInstanceOf(Error);
    expect((result.current[2] as Error).message).toBe('failed to load');
  });

  it('reports an error when neither url, script nor worker is passed', () => {
    const { result } = renderHook(() => useWebWorker({}));
    expect(result.current[2]).toMatch(/should be passed/);
  });

  it('reports an error when posting without a worker', () => {
    const { result } = renderHook(() => useWebWorker({}));
    act(() => result.current[1]('x'));
    expect(result.current[2]).toBeInstanceOf(Error);
  });
});

describe('useWebWorkerFromScript', () => {
  it('creates the worker on first render without a spurious error', () => {
    const { result } = renderHook(() => useWebWorkerFromScript('onmessage = () => {}'));
    expect(MockWorker.instances).toHaveLength(1);
    expect(MockWorker.instances[0].url).toBe('blob:mock-1');
    expect(result.current[2]).toBeUndefined();
  });

  it('revokes the blob url and terminates the worker on unmount', () => {
    const { unmount } = renderHook(() => useWebWorkerFromScript('x'));
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-1');
    expect(MockWorker.instances[0].terminated).toBe(true);
  });

  it('works in StrictMode (no revoked url used by the live worker)', () => {
    renderHook(() => useWebWorkerFromScript('x'), { wrapper: StrictMode });
    const live = MockWorker.instances.filter((w) => !w.terminated);
    expect(live).toHaveLength(1);
    expect(revokeObjectURL).not.toHaveBeenCalledWith(live[0].url);
  });
});

describe('useWebWorkerFromWorker', () => {
  it('uses the given worker and does not terminate it', () => {
    const external = new MockWorker('/ext.js');
    const { result, unmount } = renderHook(() => useWebWorkerFromWorker(asWorker(external)));
    act(() => external.emitMessage('hi'));
    expect(result.current[0]).toBe('hi');
    unmount();
    expect(external.terminated).toBe(false);
  });

  it('stops listening after unmount', () => {
    const external = new MockWorker('/ext.js');
    const { result, unmount } = renderHook(() => useWebWorkerFromWorker(asWorker(external)));
    unmount();
    act(() => external.emitMessage('late'));
    expect(result.current[0]).toBeUndefined();
  });
});

describe('non-Error values thrown in the worker', () => {
  it('passes a thrown string through', () => {
    const { result } = renderHook(() => useWebWorkerFromUrl('/w.js'));
    act(() => MockWorker.instances[0].emitError({ error: 'bad input', message: 'bad input' }));
    expect(result.current[2]).toBe('bad input');
  });

  it('wraps other thrown values in an Error using the event message', () => {
    const { result } = renderHook(() => useWebWorkerFromUrl('/w.js'));
    act(() => MockWorker.instances[0].emitError({ error: 42, message: 'Uncaught 42' }));
    expect((result.current[2] as Error).message).toBe('Uncaught 42');
  });
});
