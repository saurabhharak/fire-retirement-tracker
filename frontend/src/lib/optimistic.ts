import type { QueryClient, QueryKey } from "@tanstack/react-query";

export async function snapshotAndSet<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  updater: (prev: T) => T
): Promise<{ prev: T | undefined }> {
  await queryClient.cancelQueries({ queryKey });
  const prev = queryClient.getQueryData<T>(queryKey);
  if (prev !== undefined) {
    queryClient.setQueryData<T>(queryKey, updater(prev));
  }
  return { prev };
}

export function rollbackSnapshot<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  ctx: { prev?: T } | undefined
): void {
  if (ctx?.prev !== undefined) {
    queryClient.setQueryData<T>(queryKey, ctx.prev);
  }
}
