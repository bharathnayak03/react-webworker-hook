export type WebWorkerError = Error | string;
export type PostData<TIn> = (data: TIn, transfer?: Transferable[]) => void;
export type UseWebWorkerResult<TOut, TIn> = readonly [
    TOut | undefined,
    PostData<TIn>,
    WebWorkerError | undefined
];
export interface UseWebWorkerConfig {
    url?: string;
    /** JavaScript source to run in the worker (turned into a blob URL). */
    script?: string;
    worker?: Worker;
}
declare function useWebWorker<TOut = unknown, TIn = unknown>(config: UseWebWorkerConfig): UseWebWorkerResult<TOut, TIn>;
/**
 *  pass an URL of the web worker
 */
export declare const useWebWorkerFromUrl: <TOut = unknown, TIn = unknown>(url: string) => UseWebWorkerResult<TOut, TIn>;
/**
 * pass a string javascript script
 */
export declare const useWebWorkerFromScript: <TOut = unknown, TIn = unknown>(script: string) => UseWebWorkerResult<TOut, TIn>;
/**
 *  use existing web worker. The hook does not terminate it.
 */
export declare const useWebWorkerFromWorker: <TOut = unknown, TIn = unknown>(worker: Worker) => UseWebWorkerResult<TOut, TIn>;
export default useWebWorker;
