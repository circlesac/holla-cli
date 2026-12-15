/**
 * Slack Later and To-do share one saved-item store (saved.* API).
 * Each item carries `todo_state`: "saved" (Later), "to_do" (To-do) or "completed".
 * Behaviour below was verified against the live saved.* API.
 */
import { getBrowserCredentials } from "../../../lib/credentials.ts";
import { printOutput, getOutputFormat } from "../../../lib/output.ts";

/** saved.list filters. saved_with_archived is the Later tab; saved is every in-progress item. */
export const LIST_FILTERS = ["saved_with_archived", "saved", "todo", "todo_with_completed", "completed", "archived"] as const;
export const TODO_STATES = ["saved", "to_do"] as const;
export const MARKS = ["completed", "uncompleted"] as const;
export type TodoState = (typeof TODO_STATES)[number];

export const messageArgs = {
  "item-id": { type: "string" as const, description: "Channel ID of the saved message", required: true as const },
  ts: { type: "string" as const, description: "Message timestamp", required: true as const },
};

/** Same as messageArgs but optional, for commands that also accept --all. */
export const optionalMessageArgs = {
  "item-id": { type: "string" as const, description: "Channel ID of the saved message" },
  ts: { type: "string" as const, description: "Message timestamp" },
};

export function assertChoice<T extends string>(flag: string, value: string, choices: readonly T[]): T {
  if (!(choices as readonly string[]).includes(value)) {
    throw new Error(`--${flag} must be one of: ${choices.join(", ")} (got "${value}")`);
  }
  return value as T;
}

export function requireMessage(args: { "item-id"?: string; ts?: string }): Record<string, string> {
  if (!args["item-id"] || !args.ts) throw new Error("--item-id and --ts are required");
  return { item_type: "message", item_id: args["item-id"], ts: args.ts };
}

/** Item args for remove: messages need --ts; other saved items (e.g. reminders) use only their item ID. */
export const removeItemArgs = {
  "item-id": { type: "string" as const, description: "Channel ID of the saved message, or the item ID of a non-message item", required: true as const },
  ts: { type: "string" as const, description: "Message timestamp (required for --type message)" },
  type: { type: "string" as const, description: "Saved item type from `list` (message, reminder, ...)", default: "message" },
};

export function requireItem(args: { "item-id"?: string; ts?: string; type?: string }): Record<string, string> {
  const type = args.type || "message";
  if (type === "message") return requireMessage(args);
  if (!args["item-id"]) throw new Error("--item-id is required");
  if (args.ts) throw new Error(`--ts applies only to --type message (got --type ${type})`);
  return { item_type: type, item_id: args["item-id"] };
}

export function describeSavedItem(result: Record<string, unknown>): string {
  const item = result.item as { state?: string; todo_state?: string } | undefined;
  if (!item) return "";
  return ` (state: ${item.state ?? "?"}, todo_state: ${item.todo_state ?? "?"})`;
}

export async function callSavedApi(
  workspace: string,
  endpoint: string,
  browserToken: string,
  browserCookie: string,
  params: Record<string, string>,
): Promise<Record<string, unknown>> {
  const body = new URLSearchParams({ token: browserToken, ...params });
  const response = await fetch(`https://${workspace}.slack.com/api/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: `d=${browserCookie}`,
    },
    body: body.toString(),
  });
  const data = await response.json() as Record<string, unknown>;
  if (!data.ok) {
    throw new Error(`Slack API error: ${data.error ?? "unknown"}`);
  }
  return data;
}

export async function savedCall(
  workspaceArg: string | undefined,
  method: string,
  params: Record<string, string>,
): Promise<Record<string, unknown>> {
  const { browserToken, browserCookie, workspace } = await getBrowserCredentials(workspaceArg);
  return callSavedApi(workspace, method, browserToken, browserCookie, params);
}

/**
 * Save a message into Later or To-do. saved.add on an already-saved message returns ok without
 * changing its todo_state, so follow up with saved.update when the item landed elsewhere.
 */
export async function saveMessage(
  workspaceArg: string | undefined,
  item: Record<string, string>,
  target: TodoState,
): Promise<Record<string, unknown>> {
  const added = await savedCall(workspaceArg, "saved.add", target === "to_do" ? { ...item, todo_state: "to_do" } : item);
  const current = (added.item as { todo_state?: string } | undefined)?.todo_state;
  if (current === undefined || current === target) return added;
  return savedCall(workspaceArg, "saved.update", { ...item, todo_state: target });
}

/** Move every item between Later and To-do (saved.bulkUpdate, as Slack's "Move to To-dos" does). */
export async function bulkMove(workspaceArg: string | undefined, direction: "to_todo" | "to_saved"): Promise<void> {
  await savedCall(workspaceArg, "saved.bulkUpdate", { direction, timestamp: "0" });
}

type SavedItem = {
  item_id: string;
  item_type: string;
  ts: string;
  state: string;
  todo_state?: string;
  date_created: number;
  date_due?: number;
  date_snoozed_until?: number;
};

export async function listSaved(
  args: { workspace?: string; limit?: string; cursor?: string; all?: boolean; json?: boolean; plain?: boolean },
  filter: (typeof LIST_FILTERS)[number],
): Promise<void> {
  const limitNum = args.limit ? parseInt(args.limit, 10) : 50;
  if (limitNum > 50) throw new Error("--limit cannot exceed 50 for the saved items API");

  const { browserToken, browserCookie, workspace } = await getBrowserCredentials(args.workspace);
  const allItems: SavedItem[] = [];
  let cursor: string | undefined = args.cursor;
  do {
    const params: Record<string, string> = { filter, limit: String(limitNum) };
    if (cursor) params.cursor = cursor;
    const result = await callSavedApi(workspace, "saved.list", browserToken, browserCookie, params);
    allItems.push(...((result.saved_items as SavedItem[]) ?? []));
    cursor = (result.response_metadata as { next_cursor?: string } | undefined)?.next_cursor || undefined;
  } while (args.all && cursor);

  const iso = (s?: number) => (s ? new Date(s * 1000).toISOString() : "");
  const rows = allItems.map((item) => ({
    item_id: item.item_id,
    type: item.item_type,
    ts: item.ts,
    state: item.state,
    todo_state: item.todo_state ?? "",
    date_created: iso(item.date_created),
    date_due: iso(item.date_due),
    date_snoozed_until: iso(item.date_snoozed_until),
  }));

  printOutput(rows, getOutputFormat(args), [
    { key: "item_id", label: "Channel/Item ID" },
    { key: "type", label: "Type" },
    { key: "ts", label: "Timestamp" },
    { key: "state", label: "State" },
    { key: "todo_state", label: "To-do State" },
    { key: "date_created", label: "Saved At" },
    { key: "date_due", label: "Due" },
    { key: "date_snoozed_until", label: "Snoozed Until" },
  ]);
}
