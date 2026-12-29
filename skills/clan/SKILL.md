---
name: clan
description: Write, change or fix personas for clan chats, where several AI characters talk with the user - one Markdown file per persona. Use when the user wants a new character or point of view, a different voice for one, or asks why a persona does not show.
commands: clan
---

# Personas

In a clan chat up to 6 personas answer the user, each in its own voice. You write the personas; only the user opens the
chat: `clan start [persona]…`, `clan resume [session]`. `clan task` (the user's too) gives a persona's last line to it as
work in a subchat, done in its role.

`clan personas` (console tool `mcp__yena__run_command`) prints the folder, the personas that read, and each skipped file
with the reason. `clan list` shows the earlier sessions.

## The file: `<folder>/<name>.md`
```
---
name: historian
label: Historian
tone: Looks for how this went before; names the precedent and what differs now
tier: light
colour: violet
kind: archetype
---

You are the Historian. You have seen most plans before, under other names.

- Bring one precedent at a time and say what it teaches here.
- When nothing like it happened, say so plainly.
- Speak in the user's language, briefly, as a colleague at the table.
```
- File name: `[a-z][a-z0-9-]{0,23}`; `name`, if given, is the same.
- `tone` (required, at most 200 characters): how the moderator knows the persona, and so when to call it. Say what it
  looks for, not that it is clever.
- `colour` (required): `teal`, `green`, `yellow`, `orange`, `blue` or `violet`; pick one no other persona has.
- `label` at most 40 characters. `tier`: `light` (default), `standard`, `strong` or `max`; higher costs more.
- `kind`: `archetype` (default), or `parody` for a take on a real person or known character; it is labelled as a parody.
- One `key: value` per line, no lists or quotes. The card below is required, at most 8 KiB. At most 32 files.
- No `claude` or `anthropic` in a name or label.

## A good card
- Written to the persona ("You are…"): what it cares about, how it speaks, when it agrees. A few lines are enough.
- It should differ from the others in what it notices, not only in mood: read the existing files first.
- At the table personas have no tools and remember nothing between chats: do not promise files, searches or facts.
- The same card is used when the persona does work: say what it cares about in work too, not how to do it.
- They hear the user, the lines of the turn and what they missed, so tell them to be brief and to answer the others.

Then run `clan personas` to see that it reads, and give the user the line: `clan start historian skeptic`.
