/**
 * Slack Later / To-do share one saved-item store (saved.* API).
 * Each item carries `todo_state`: "saved" (Later), "to_do" (To-do) or "completed".
 * Values verified against the live saved.* API.
 */
export const LIST_FILTERS = ["saved", "todo", "completed", "archived"] as const;
export const TODO_STATES = ["saved", "to_do"] as const;
export const MARKS = ["completed", "uncompleted"] as const;

export function assertChoice<T extends string>(flag: string, value: string, choices: readonly T[]): T {
  if (!(choices as readonly string[]).includes(value)) {
    throw new Error(`--${flag} must be one of: ${choices.join(", ")} (got "${value}")`);
  }
  return value as T;
}

export function describeSavedItem(result: Record<string, unknown>): string {
  const item = result.item as { state?: string; todo_state?: string } | undefined;
  if (!item) return "";
  return ` (state: ${item.state ?? "?"}, todo_state: ${item.todo_state ?? "?"})`;
}
