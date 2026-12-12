import { defineCommand } from "citty";
import { getBrowserCredentials } from "../../../lib/credentials.ts";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs } from "../../../lib/args.ts";
import { callSavedApi } from "./list.ts";
import { describeSavedItem } from "./states.ts";

export const addCommand = defineCommand({
  meta: { name: "add", description: "Add a message to Later (or To-do with --todo)" },
  args: {
    ...commonArgs,
    "item-id": {
      type: "string",
      description: "Channel ID or item ID",
      required: true,
    },
    ts: {
      type: "string",
      description: "Message timestamp",
      required: true,
    },
    todo: {
      type: "boolean",
      description: "Add as a To-do instead of Later",
    },
  },
  async run({ args }) {
    try {
      const { browserToken, browserCookie, workspace } = await getBrowserCredentials(args.workspace);

      const params: Record<string, string> = {
        item_type: "message",
        item_id: args["item-id"],
        ts: args.ts,
      };
      if (args.todo) params.todo_state = "to_do";

      const result = await callSavedApi(workspace, "saved.add", browserToken, browserCookie, params);

      console.log(`\x1b[32m✓\x1b[0m Added to ${args.todo ? "To-do" : "Later"}${describeSavedItem(result)}`);
    } catch (error) {
      handleError(error);
    }
  },
});
