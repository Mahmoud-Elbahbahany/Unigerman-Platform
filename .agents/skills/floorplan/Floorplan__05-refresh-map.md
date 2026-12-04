# Prompt: Update an existing floorplan after the code changed

**Project root:** `[PATH]`

A map already exists in `floorplan/`. Do not redraw it from scratch.

1. Re-read only what is new or different: new directories, renamed files, files whose exports, routes, or top-of-file comments changed. Edits inside a function body that do not change what the file is for do not need a new sentence.
2. Carry names and descriptions onto moved or renamed files and routes. Drop entries for deleted files. Flag a description for review when the file's public shape changed (new exports, new or removed routes).
3. If a new directory landed outside every glob, add a glob on the part it belongs to, or add a child node when it is a new responsibility. Keep unassigned code under about 10%.
4. If the change is large (a new app, a new outside service, a new main job), update node summaries and flows. Otherwise leave the structure alone.
5. Fill descriptions only for new and flagged files and routes, using [Floorplan__03-describe-files.md](Floorplan__03-describe-files.md). Keys stay stable.
6. Replace `floorplan/recent-work.json` using [Floorplan__06-recent-work.md](Floorplan__06-recent-work.md). Highlights always mean "this update", never the whole history.
7. Do not edit `graph.json` or `index.html` by hand.

## Report

Start with what changed for what I asked:

- which parts moved, appeared, or were removed
- which descriptions you rewrote and why
- any new link the file scan still cannot see, which you added as an edge
- high-severity risks in the files you touched (secrets in code, open data changes with no sign-in). Never print a secret's value.
