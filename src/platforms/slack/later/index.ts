import { defineCommand } from "citty";
import { listCommand } from "./list.ts";
import { removeCommand } from "./remove.ts";
import { addCommand } from "./add.ts";
import { updateCommand } from "./update.ts";
import { makeMoveCommand } from "./move.ts";

export const laterCommand = defineCommand({
  meta: { name: "later", description: "Manage Slack Later (saved items) via browser session" },
  subCommands: {
    list: listCommand,
    add: addCommand,
    "move-to-todo": makeMoveCommand("move-to-todo", "to_do"),
    update: updateCommand,
    remove: removeCommand,
  },
});
