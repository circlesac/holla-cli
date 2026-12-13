import { defineCommand } from "citty";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs } from "../../../lib/args.ts";
import { describeSavedItem, messageArgs, requireMessage, saveMessage } from "./saved.ts";

export const addCommand = defineCommand({
  meta: { name: "add", description: "Save a message to Later (moves it out of To-do if already there)" },
  args: { ...commonArgs, ...messageArgs },
  async run({ args }) {
    try {
      const result = await saveMessage(args.workspace, requireMessage(args), "saved");
      console.log(`\x1b[32m✓\x1b[0m Saved to Later${describeSavedItem(result)}`);
    } catch (error) {
      handleError(error);
    }
  },
});
