import { defineCommand } from "citty";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs, cursorPaginationArgs } from "../../../lib/args.ts";
import { describeSavedItem, listSaved, messageArgs, requireMessage, saveMessage, savedCall } from "../later/saved.ts";
import { makeMoveCommand } from "../later/move.ts";
import { updateCommand } from "../later/update.ts";
import { removeCommand } from "../later/remove.ts";

const listCommand = defineCommand({
  meta: { name: "list", description: "List To-dos" },
  args: {
    ...commonArgs,
    ...cursorPaginationArgs,
    completed: { type: "boolean", description: "List completed To-dos instead" },
  },
  async run({ args }) {
    try {
      await listSaved(args, args.completed ? "completed" : "todo");
    } catch (error) {
      handleError(error);
    }
  },
});

const addCommand = defineCommand({
  meta: { name: "add", description: "Add a message to To-do (moves it from Later if already saved)" },
  args: { ...commonArgs, ...messageArgs },
  async run({ args }) {
    try {
      const result = await saveMessage(args.workspace, requireMessage(args), "to_do");
      console.log(`\x1b[32m✓\x1b[0m Added to To-do${describeSavedItem(result)}`);
    } catch (error) {
      handleError(error);
    }
  },
});

function makeMarkCommand(name: string, mark: "completed" | "uncompleted") {
  return defineCommand({
    meta: { name, description: mark === "completed" ? "Mark a To-do complete" : "Reopen a completed To-do" },
    args: { ...commonArgs, ...messageArgs },
    async run({ args }) {
      try {
        // Completing needs todo_state=completed alongside mark; "uncompleted" is not a valid
        // todo_state, so reopen sends mark only and Slack returns the item to To-do.
        const params = { ...requireMessage(args), mark, ...(mark === "completed" ? { todo_state: "completed" } : {}) };
        const result = await savedCall(args.workspace, "saved.update", params);
        console.log(`\x1b[32m✓\x1b[0m ${mark === "completed" ? "Completed" : "Reopened"}${describeSavedItem(result)}`);
      } catch (error) {
        handleError(error);
      }
    },
  });
}

export const todoCommand = defineCommand({
  meta: { name: "todo", description: "Manage Slack To-dos (saved items) via browser session" },
  subCommands: {
    list: listCommand,
    add: addCommand,
    complete: makeMarkCommand("complete", "completed"),
    reopen: makeMarkCommand("reopen", "uncompleted"),
    "move-to-later": makeMoveCommand("move-to-later", "saved"),
    update: updateCommand,
    remove: removeCommand,
  },
});
