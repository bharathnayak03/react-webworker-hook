import {
  useState, useEffect, useRef, useCallback,
} from 'react';

export type WebWorkerError = Error | string;

export type PostData<TIn> = (data: TIn, transfer?: Transferable[]) => void;

export type UseWebWorkerResult<TOut, TIn> = readonly [
  TOut | undefined,
  PostData<TIn>,
  WebWorkerError | undefined,
];

export interface UseWebWorkerConfig {
  url?: string;
  /** JavaScript source to run in the worker (turned into a blob URL). */
  script?: string;
  worker?: Worker;
}

interface WorkerState<TOut> {
  data: TOut | undefined;
  error: WebWorkerError | undefined;
}

const MISSING_WORKER_ERROR = 'Either Worker url, script or worker should be passed';

/**
 * Turns a worker ErrorEvent into something useful.
 * `errorEvent.error` is null for script load failures, cross-origin
 * scripts and in some browsers, so fall back to the message.
 */
function toError(errorEvent: ErrorEvent): WebWorkerError {
  // `error` is whatever the worker threw, so it may not be an Error.
  const thrown: unknown = errorEvent.error;

  if (thrown instanceof Error || typeof thrown === 'string') {
    return thrown;
  }
  // For anything else (null for load failures and cross-origin scripts, or a
  // thrown number/object) the browser's message is the most useful text.
  return new Error(errorEvent.message || 'Unknown web worker error');
}

function useWebWorker<TOut = unknown, TIn = unknown>(
  config: UseWebWorkerConfig,
): UseWebWorkerResult<TOut, TIn> {
  const { url, script, worker: externalWorker } = config;
  const workerRef = useRef<Worker | undefined>(undefined);

  const [state, setState] = useState<WorkerState<TOut>>({
    data: undefined,
    error: undefined,
  });

  useEffect(() => {
    let worker: Worker;
    // Workers created by the hook are owned (and terminated) by the hook.
    // Workers passed in by the caller are left running.
    let ownsWorker: boolean;
    let blobUrl: string | undefined;

    if (url) {
      worker = new Worker(url);
      ownsWorker = true;
    } else if (script !== undefined) {
      blobUrl = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
      worker = new Worker(blobUrl);
      ownsWorker = true;
    } else if (externalWorker) {
      worker = externalWorker;
      ownsWorker = false;
    } else {
      workerRef.current = undefined;
      setState({ data: undefined, error: MISSING_WORKER_ERROR });
      return undefined;
    }

    // Clear any error left over from a previous (or missing) worker.
    setState((prev) => (prev.error === undefined ? prev : { data: prev.data, error: undefined }));

    const onMessage = (event: MessageEvent<TOut>) => {
      setState({ data: event.data, error: undefined });
    };
    const onError = (event: ErrorEvent) => {
      setState({ data: undefined, error: toError(event) });
    };
    const onMessageError = () => {
      setState({ data: undefined, error: new Error('Received a message that could not be deserialized') });
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.addEventListener('messageerror', onMessageError);
    workerRef.current = worker;

    return () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      worker.removeEventListener('messageerror', onMessageError);
      if (ownsWorker) {
        worker.terminate();
      }
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
      if (workerRef.current === worker) {
        workerRef.current = undefined;
      }
    };
  }, [url, script, externalWorker]);

  /**
   *  Posts data to the web worker. Stable across renders.
   */
  const postData = useCallback<PostData<TIn>>((data, transfer) => {
    const worker = workerRef.current;

    if (!worker) {
      setState({ data: undefined, error: new Error('Worker not Initialized') });
      return;
    }
    if (transfer) {
      worker.postMessage(data, transfer);
    } else {
      worker.postMessage(data);
    }
  }, []);

  return [state.data, postData, state.error] as const;
}

/**
 *  pass an URL of the web worker
 */
export const useWebWorkerFromUrl = <TOut = unknown, TIn = unknown>(
  url: string,
) => useWebWorker<TOut, TIn>({ url });

/**
 * pass a string javascript script
 */
export const useWebWorkerFromScript = <TOut = unknown, TIn = unknown>(
  script: string,
) => useWebWorker<TOut, TIn>({ script });

/**
 *  use existing web worker. The hook does not terminate it.
 */
export const useWebWorkerFromWorker = <TOut = unknown, TIn = unknown>(
  worker: Worker,
) => useWebWorker<TOut, TIn>({ worker });

export default useWebWorker;
