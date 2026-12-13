import { defineCommand } from "citty";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs } from "../../../lib/args.ts";
import { messageArgs, requireMessage, savedCall } from "./saved.ts";

export const removeCommand = defineCommand({
  meta: { name: "remove", description: "Remove a saved message from Later/To-do entirely" },
  args: { ...commonArgs, ...messageArgs },
  async run({ args }) {
    try {
      await savedCall(args.workspace, "saved.delete", requireMessage(args));
      console.log(`\x1b[32m✓\x1b[0m Removed saved item`);
    } catch (error) {
      handleError(error);
    }
  },
});
