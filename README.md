# clan

Role play that gets things done: several personas talk with the user in one chat, and what the table settles on, a persona does as work.

| | |
|---|---|
| Category | `integration` |
| Commands | `clan` |
| Skill | [skills/clan/SKILL.md](skills/clan/SKILL.md), how an assistant uses it |
| Depends on | `chat` (the chat profile API: `openProfileChat`, `checkProfile`, the tiers and tones; the profile sets `mainText` and `agentInput`), `md` (`hubDirFor`, the hub folder) |
| Also needs | a chat provider that runs module chats: `claude`, `gemini` or `grok` |
| Data | none of its own, see [Data](#data) |
| Environment | none; the chat uses the login or API key of its provider (see its README) |

## How a clan chat works

- A clan chat is the user's chat with a profile. The moderator is the main model with only `Agent` and `SendMessage`; each persona is a tool-less subagent whose reply is its line.
- The moderator speaks only as a stage director: a muted third-person action before a persona's call, never speech.
- The personas hear the user's words, the lines said in the turn and what was said while they were silent, not the moderator's cue.
- They speak one after another, so the second hears the first and can answer it. A persona called by name is the one that answers.
- A turn where nobody answers shows `No one answered`.
- The chat opens with a banner that says the personas are AI characters.

## From talk to work

1. Ask a persona for the task: "Skeptic, write it as a task". It writes the whole of it.
2. `/clan task` in the chat: its line opens in your editor, then you confirm it.
3. The persona does the work in a [subchat](https://github.com/hyenayena/chat/blob/develop/docs/subchats.md) of its own.
4. The report comes back to the table: the exact text as a card, and one or two personas answer it in their voices.

- **The role stays, the facts too.** The voice is in how the persona talks; code, commits, numbers and failures are plain and exact.
- **Rights** are a subchat's: no project files, or with `--project <name>` a new worktree of an isolated project. Its questions come to the clan chat.
- **Only you start work.** The moderator and the personas cannot.
- **When the report comes** follows chat's rules for messages by themselves: some providers hold it until your next message.

## Commands

| Command | Assistant | What it does |
|---|---|---|
| `clan` | | Shows the help |
| `clan start [persona]…` | deny | Opens a clan chat with the named personas; none means every persona in the hub; at most 6 |
| `clan list` (alias `ls`) | safe | Lists the earlier clan sessions: id, title, last activity, personas |
| `clan resume [session]` | deny | Reopens a clan session with the same personas; a full id or at least 8 characters of it, none means the newest |
| `clan task [persona] [--project <name>]` | deny | Gives the last line of the open clan chat (or of that persona) to its persona as work, after you edit and confirm it |
| `clan personas` | safe | Lists the personas (name, label, tier, colour, kind, tone), the folder and the skipped files with their reasons |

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

- **Memory:** there is none across chats. In a resumed session the personas start anew and are told what was said, the oldest left out past 16 KiB.
- **Sessions:** a clan session does not appear in `chat resume`, and fork and rewind are refused for it.
- **No tools at the table:** the personas' subagents cannot read files, run commands or use MCP servers.
- **Model output:** the personas' lines are model output; the card and the names reach the model and the transcript.
- **Static names:** names and cards cannot be changed from the chat.
- **Line breaks:** a persona line reaches the next persona as one row (line breaks become ` / `), so it cannot fake another speaker's row. The user's text goes in as is.

Not verified live yet:

- the `SendMessage` reply after the turn ended, and the next persona called after it;
- `PASS` hidden, the call cap, `No one answered`;
- a report discussed in roles, and work done in a role;
- `clan resume` replays, and `SendMessage` accepting the rewritten message.

## Development

`./yena dev check clan` (from the console: `dev check clan`). The scripts run inside the yena tree: `tsc` and `tsx` come from the root's `node_modules`, and the module imports host types from `src/api.ts`. The architecture is in `/data/md/architecture/clan.md`.
