import { defineCommand } from "citty";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs } from "../../../lib/args.ts";
import { removeItemArgs, requireItem, savedCall } from "./saved.ts";

export const removeCommand = defineCommand({
  meta: { name: "remove", description: "Remove a saved item (message, reminder, ...) from Later/To-do entirely" },
  args: { ...commonArgs, ...removeItemArgs },
  async run({ args }) {
    try {
      await savedCall(args.workspace, "saved.delete", requireItem(args));
      console.log(`\x1b[32m✓\x1b[0m Removed saved item`);
    } catch (error) {
      handleError(error);
    }
  },
});
