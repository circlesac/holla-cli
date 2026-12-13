import { defineCommand } from "citty";
import { handleError } from "../../../lib/errors.ts";
import { commonArgs, cursorPaginationArgs } from "../../../lib/args.ts";
import { LIST_FILTERS, assertChoice, listSaved } from "./saved.ts";

export { callSavedApi } from "./saved.ts";

export const listCommand = defineCommand({
  meta: { name: "list", description: "List Later items (use todo list for To-dos)" },
  args: {
    ...commonArgs,
    ...cursorPaginationArgs,
    filter: {
      type: "string",
      description: `Raw saved.list filter: ${LIST_FILTERS.join(", ")} (default: saved_with_archived = Later tab)`,
    },
  },
  async run({ args }) {
    try {
      const filter = assertChoice("filter", args.filter ?? "saved_with_archived", LIST_FILTERS);
      await listSaved(args, filter);
    } catch (error) {
      handleError(error);
    }
  },
});
