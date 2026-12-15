# holla-cli

CLI for interacting with Slack from the terminal.

```
holla slack <command> <action> [--flags]
```

## Install

```bash
# From source
bun install
bun run build  # outputs dist/holla

# Or run directly
bun run src/index.ts
```

## Quick Start

```bash
# Authenticate via OAuth (opens browser)
holla slack auth login

# Or paste a token directly
holla slack auth login --token xoxb-...

# Register multiple tokens against the same team with custom aliases
holla slack auth login --token xoxp-... --name acme_bot
holla slack auth login --token xoxp-... --name acme_ops
```

## Commands

### Auth

```bash
holla slack auth login                       # OAuth login (default)
holla slack auth login --token xoxp-...      # Login with a pasted token
holla slack auth login --token xoxp-... --name acme_bot
                                              # ...with a custom alias so multiple tokens
                                              # can coexist against the same team
holla slack auth logout                       # Remove stored credentials
holla slack auth status                       # Show auth status for all workspaces
```

### Credential storage

Slack tokens and browser session credentials are encrypted at rest with AES-256-GCM. holla
creates a random 32-byte key at `~/.config/holla/.encryption_key` with mode `0600`, and stores
encrypted workspace records under `~/.config/holla/credentials` with mode `0600`. The key is
read automatically on each run, so no password prompt is needed. Existing plaintext records
are encrypted automatically the next time holla reads them. This protects against casual file
disclosure; a local process that can read both the key and credential directory can still
decrypt the tokens.

### Channels

```bash
holla slack channels list                          # List channels
holla slack channels info --channel #general       # Channel details
holla slack channels history --channel #general    # Message history
holla slack channels create --name new-channel     # Create channel
holla slack channels join --channel #general       # Join channel
holla slack channels leave --channel #general      # Leave channel
holla slack channels topic --channel #general --topic "New topic"
```

### Chat

```bash
holla slack chat send --channel #general --message "Hello!"
echo "piped message" | holla slack chat send --channel #general
holla slack chat edit --channel #general --ts 1234 --message "Updated"
holla slack chat delete --channel #general --ts 1234
holla slack chat schedule --channel #general --message "Later" --post-at 1735689600
```

### Search

```bash
holla slack search messages --query "deploy"
holla slack search files --query "report"
```

### Users

```bash
holla slack users list
holla slack users info --user @john
holla slack users find --email john@example.com
holla slack users profile --user @john
```

### Reactions

```bash
holla slack reactions add --channel #general --ts 1234 --name thumbsup
holla slack reactions remove --channel #general --ts 1234 --name thumbsup
```

### Files

```bash
holla slack files upload --channel #general --file ./report.pdf
holla slack files list
holla slack files delete --file F1234
```

### Other Commands

```bash
holla slack pins add/list/remove
holla slack stars add/list/remove
holla slack bookmarks add/edit/list/remove
holla slack reminders add/list/info/complete/delete
holla slack dnd status/snooze/unsnooze/end
holla slack groups create/list/update/enable/disable/members/set-members
holla slack emoji list
holla slack team info/profile
```

### Slack Lists

Slack Lists require the `lists:read` and `lists:write` scopes in the holla Slack app.
List IDs or full Slack List URLs are accepted. Existing workspaces must re-authorize after
these scopes are added (`holla slack auth login --workspace <name>`).

```bash
holla slack lists read --list F123456789 --all
holla slack lists info --list https://workspace.slack.com/lists/T123/F123
holla slack lists create --name "Publication Schedule"
holla slack lists add --list F123456789 --fields '[{"column_id":"Col123","rich_text":[{"type":"rich_text","elements":[{"type":"rich_text_section","elements":[{"type":"text","text":"New topic"}]}]}]}'
holla slack lists update --list F123456789 --row Rec123456 --fields '[{"column_id":"Col456","select":["Opt123"]}]'
holla slack lists delete --list F123456789 --row Rec123456
```

### Later and To-do

Slack keeps Later and To-do in one saved-item store (`saved.*` API) and moved existing Later
items into To-do. Each item has a `todo_state`: `saved` (Later), `to_do` (To-do), or
`completed`. These commands use the Slack desktop app's browser session (macOS), not the
OAuth token. Messages are identified by `--item-id <channel ID> --ts <message ts>`.

```bash
# To-do
holla slack todo list --json                 # --completed for completed To-dos
holla slack todo add --item-id C123 --ts 1700000000.000100   # also moves it out of Later
holla slack todo complete --item-id C123 --ts 1700000000.000100
holla slack todo reopen --item-id C123 --ts 1700000000.000100
holla slack todo update --item-id C123 --ts 1700000000.000100 --date-due tomorrow
holla slack todo move-to-later --item-id C123 --ts 1700000000.000100
holla slack todo remove --item-id C123 --ts 1700000000.000100

# Later
holla slack later list --json                # Later tab; --filter for raw saved.list filters
holla slack later add --item-id C123 --ts 1700000000.000100  # also moves it out of To-do
holla slack later move-to-todo --item-id C123 --ts 1700000000.000100
holla slack later move-to-todo --all         # every Later item, like Slack's "Move to To-dos"
holla slack later remove --item-id C123 --ts 1700000000.000100
holla slack later remove --item-id Sa0123 --type reminder # non-message item; type from `list`
```

`todo move-to-later --all` moves every To-do back to Later. Write commands print the resulting
`state` and `todo_state`; confirm them after a write.

### Raw API Passthrough

For any Slack API method not covered by the commands above:

```bash
holla slack api conversations.requestSharedInvite.approve --invite-id I123
holla slack api chat.scheduledMessages.list
holla slack api admin.conversations.restrictAccess.addGroup --channel-id C123
```

## Name Resolution

Use `#channel` and `@user` syntax — they resolve to IDs automatically:

```bash
holla slack chat send --channel #general --message "Hello!"
holla slack users info --user @john
```

Raw IDs work too: `--channel C01234567`

## Output Formats

```bash
holla slack channels list              # table (default)
holla slack channels list --json       # JSON output
holla slack channels list --plain      # tab-separated, no color
```

## Multi-Workspace

```bash
# With one workspace, --workspace can be omitted
holla slack channels list

# With multiple workspaces, specify which one
holla slack channels list --workspace circles
```

## Skills

| Skill | Description |
|-------|-------------|
| **holla** | Operate holla across messaging providers; includes Slack commands, gotchas, and verification |

### Claude Code

```bash
# Add marketplace
/plugin marketplace add circlesac/holla-cli

# Install plugin
/plugin install holla
```

### Pi

```bash
pi install git:github.com/circlesac/holla-cli
# or: npx @earendil-works/pi-coding-agent install git:github.com/circlesac/holla-cli
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `SLACK_TOKEN` | Override token for all commands |
| `SLACK_CLIENT_ID` | Custom OAuth client ID |
| `SLACK_CLIENT_SECRET` | Custom OAuth client secret |
