/** Applies what the user added and removed to the latest list, keeping the changes of others. */
export function mergeList<T>(
  before: readonly T[],
  edited: readonly T[],
  latest: readonly T[],
): T[] {
  const removed = before.filter((item) => !edited.includes(item));
  const added = edited.filter((item) => !before.includes(item));
  return [...new Set([...latest.filter((item) => !removed.includes(item)), ...added])];
}
