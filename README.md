# GFM Viewer

A live **GitHub Flavored Markdown** editor and preview — an improved take on
[loilo/gfm-preview](https://loilo.github.io/gfm-preview/).

## What's improved

- **Hide the editor with one click.** The toolbar's **Hide editor** button (or
  the **Preview** tab) collapses the editor and shows only the rendered
  document — which is **centered on the x-axis** at a comfortable GitHub-style
  reading width. Click **Show editor** (or `Cmd/Ctrl + \`) to bring it back.
- **Three view modes:** Editor · Split · Preview.
- **Dark mode** for the whole UI and the rendered document (`Cmd/Ctrl + Shift + L`).
- **Draggable split** with synced scrolling between editor and preview —
  toggle the sync on/off with the **Sync scroll** button (shown in split view).
- **Edit a local file.** Click **📂 Open file** to link a Markdown file on your
  disk. External edits to that file flow into the editor automatically, and
  **Save** (or `Cmd/Ctrl + S`) writes your changes back. If the file changes on
  disk while you have unsaved edits, you're warned and can choose **Keep my
  edits** (overwrite the file) or **Load file** (discard your edits).
- **Copy HTML** and **Download** a fully self-contained styled `.html` file.
- **Autosaves** your document, view mode and theme to `localStorage`.

## Run it

It's a static site — no build step. Either open `index.html` directly, or:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## How it works

- [`marked`](https://marked.js.org) parses GitHub Flavored Markdown.
- [`marked-highlight`](https://github.com/markedjs/marked-highlight) +
  [`highlight.js`](https://highlightjs.org) add code syntax highlighting.
- [`DOMPurify`](https://github.com/cure53/DOMPurify) sanitizes the output HTML.
- [`github-markdown-css`](https://github.com/sindresorhus/github-markdown-css)
  gives the preview its authentic GitHub look (light + dark).

Dependencies load from CDNs, so an internet connection is needed on first load.

Linking a local file uses the browser's
[File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API),
so the **📂 Open file** button only appears in browsers that support it
(Chrome, Edge and other Chromium-based browsers). The link lasts for the
session; reopen the file after a reload.

## Keyboard shortcuts

| Shortcut              | Action               |
| --------------------- | -------------------- |
| `Cmd/Ctrl + \`        | Toggle editor on/off    |
| `Cmd/Ctrl + Shift + L`| Toggle dark mode        |
| `Cmd/Ctrl + S`        | Save to the linked file |
| `Tab` (in editor)     | Insert two spaces       |
