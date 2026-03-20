declare module "react" {
  export interface MutableRefObject<T> {
    current: T;
  }

  export type DependencyList = readonly unknown[];

  export function useRef<T>(initialValue: T): MutableRefObject<T>;

  export function useState<S>(
    initialState: S | (() => S),
  ): [S, (value: S | ((prevState: S) => S)) => void];

  export function useCallback<T extends (...args: any[]) => any>(
    callback: T,
    deps: DependencyList,
  ): T;

  export function useEffect(
    effect: () => void | (() => void),
    deps?: DependencyList,
  ): void;
}
