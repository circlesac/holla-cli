import { defineCommand } from "citty";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs } from "../../../lib/args.ts";
import { bulkMove, describeSavedItem, optionalMessageArgs, requireMessage, savedCall, type TodoState } from "./saved.ts";

/** Build a move command: one message by --item-id/--ts, or every item with --all (saved.bulkUpdate). */
export function makeMoveCommand(name: string, target: TodoState) {
  const toLabel = target === "to_do" ? "To-do" : "Later";
  const fromLabel = target === "to_do" ? "Later" : "To-do";
  return defineCommand({
    meta: { name, description: `Move a message (or --all items) from ${fromLabel} to ${toLabel}` },
    args: {
      ...commonArgs,
      ...optionalMessageArgs,
      all: { type: "boolean", description: `Move every ${fromLabel} item to ${toLabel}` },
    },
    async run({ args }) {
      try {
        if (args.all) {
          if (args["item-id"] || args.ts) throw new Error("--all cannot be combined with --item-id/--ts");
          await bulkMove(args.workspace, target === "to_do" ? "to_todo" : "to_saved");
          console.log(`\x1b[32m✓\x1b[0m Moved all ${fromLabel} items to ${toLabel}`);
          return;
        }
        const result = await savedCall(args.workspace, "saved.update", { ...requireMessage(args), todo_state: target });
        console.log(`\x1b[32m✓\x1b[0m Moved to ${toLabel}${describeSavedItem(result)}`);
      } catch (error) {
        handleError(error);
      }
    },
  });
}
