# clan

Several personas talk with the user in one chat: to weigh a decision from different sides, or just to chat with characters.

| | |
|---|---|
| Category | `integration` |
| Commands | `clan` |
| Skill | [SKILL.md](SKILL.md), how an assistant uses it |
| Depends on | `chat` (the chat profile API: `openProfileChat`, `checkProfile`, the tiers and tones; the profile sets `mainText` and `agentInput`), `md` (`hubDirFor`, the hub folder) |
| Also needs | a chat provider that runs module chats, such as `claude` |
| Data | none of its own, see [Data](#data) |
| Environment | none; the chat uses the login or API key of its provider (see the `claude` README) |

## How a clan chat works

- A clan chat is the user's chat with a profile. The moderator is the main model with only `Agent` and `SendMessage`; each persona is a tool-less subagent whose reply is its line.
- The moderator speaks only as a stage director: a muted third-person action before a persona's call, never speech.
- The personas hear the user's words and the lines said in the turn, not the moderator's cue.
- A turn where nobody answers shows `No one answered`.
- The chat opens with a banner: "The personas are AI characters (fiction); their lines come from Claude Code through yena's chat."

## Commands

| Command | Assistant | What it does |
|---|---|---|
| `clan` | | Shows the help |
| `clan start [persona]…` | deny | Opens a clan chat with the named personas; none means every persona in the hub; at most 6 |
| `clan list` (alias `ls`) | safe | Lists the earlier clan sessions: id, title, last activity, personas |
| `clan resume [session]` | deny | Reopens a clan session with the same personas; a full id or at least 8 characters of it, none means the newest |
| `clan personas` | safe | Lists the personas (name, label, tier, colour, kind), the folder and the skipped files with their reasons |

The chat opens from the user's console only; an assistant or an unattended run cannot start or write to a clan chat.

## Personas

A persona is a Markdown file `<name>.md` in the clan folder of the md hub, `<hub>/clan` (today `/data/md/clan`). Clan never writes there. The starter personas `skeptic`, `pragmatist` and `dreamer` are plain hub files, not code.

### Frontmatter

One `key: value` per line:

| Key | Required | Value |
|---|---|---|
| `tone` | yes | At most 200 characters; the persona's description for the moderator |
| `colour` | yes | `teal`, `green`, `yellow`, `orange`, `blue` or `violet` |
| `name` | no | Must equal the file name without `.md` |
| `label` | no | At most 40 characters; defaults to the name capitalised |
| `tier` | no | `light` (default), `standard`, `strong` or `max` |
| `kind` | no | `archetype` (default) or `parody`. A parody's label gets the suffix ` (parody)`, and the persona says it is a parody |

### File rules

- The body after the closing `---` is the persona's card: required, at most 8 KiB.
- The file is at most 16 KiB and a regular file (no symlinks).
- File names match `[a-z][a-z0-9-]{0,23}`. A name or label containing `claude` or `anthropic` (any case) is refused.
- At most 32 `.md` files are read. An invalid file is skipped and `clan personas` shows why.

## Data

Clan writes no files; the personas are the hub files above. The chat module keeps the session bindings and the finished persona lines of clan sessions in its data dir (`chat/profiles.json`, `chat/profile-lines/`).

## Limits and known risks

- **Memory:** there is none across chats. A resumed clan session shows the saved persona lines, but the personas themselves are respawned.
- **Sessions:** a clan session does not appear in `chat resume`, and fork and rewind are refused for it.
- **No tools:** the personas' subagents cannot read files, run commands or use MCP servers.
- **Model output:** the personas' lines are model output; the card and the names reach the model and the transcript.
- **Static names:** names and cards cannot be changed from the chat.
- **Line breaks:** a persona line reaches the next persona as one row (line breaks become ` / `), so it cannot fake another speaker's row. The user's text goes in as is.

Not verified live yet:

- the foreground persona line, and the `SendMessage` reply after the turn ended;
- `PASS` hidden, the call cap, and `settingSources: []` with a claude-login credential;
- direction only before a persona, no trailing summary, `No one answered`;
- the personas reacting to the user's words;
- `clan resume` replays, and `SendMessage` accepting the rewritten message.

## Development

`./yena dev check clan` (from the console: `dev check clan`). The scripts run inside the yena tree: `tsc` and `tsx` come from the root's `node_modules`, and the module imports host types from `src/api.ts`. The architecture is in `/data/md/architecture/clan.md`.
