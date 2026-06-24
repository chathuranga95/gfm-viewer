/* ───────────────────────────────────────────────────────────
   GFM Viewer — application logic
   ─────────────────────────────────────────────────────────── */
(function () {
  "use strict";

  const STORAGE = {
    doc: "gfm-viewer:doc",
    view: "gfm-viewer:view",
    theme: "gfm-viewer:theme",
    split: "gfm-viewer:split",
    sync: "gfm-viewer:sync",
  };

  const SAMPLE = `# GFM Viewer

A live **GitHub Flavored Markdown** editor and preview.

> Hit **Hide editor** (or the **Preview** tab) to read the rendered
> document on its own — centered on screen, just like a GitHub page.

## What it renders

- Headings, **bold**, _italic_, ~~strikethrough~~ and \`inline code\`
- [Links](https://github.com), images and autolinks: https://github.com
- Task lists:
  - [x] Hide the editor with one click
  - [x] Center the preview on the x-axis
  - [ ] Anything else you can think of

## Tables

| Feature        | Original | GFM Viewer |
| -------------- | :------: | :--------: |
| Live preview   |    ✓     |     ✓      |
| Hide editor    |    —     |     ✓      |
| Centered read  |    —     |     ✓      |
| Dark mode      |    —     |     ✓      |

## Code

\`\`\`js
function greet(name) {
  return \`Hello, \${name}!\`;
}
console.log(greet("world"));
\`\`\`

## Quote & rule

> "Markdown is a way to write content for the web."

---

Made with marked + highlight.js + github-markdown-css.
`;

  // ── Configure marked with syntax highlighting + GFM ───────
  marked.use(
    markedHighlight.markedHighlight({
      langPrefix: "hljs language-",
      highlight(code, lang) {
        const language = hljs.getLanguage(lang) ? lang : "plaintext";
        return hljs.highlight(code, { language }).value;
      },
    })
  );
  marked.setOptions({ gfm: true, breaks: false });

  // ── Element handles ───────────────────────────────────────
  const body = document.body;
  const editor = document.getElementById("editor");
  const preview = document.getElementById("preview");
  const previewScroll = document.getElementById("preview-scroll");
  const editorPane = document.getElementById("editor-pane");
  const divider = document.getElementById("divider");
  const stats = document.getElementById("stats");
  const viewModes = document.getElementById("view-modes");
  const toggleEditorBtn = document.getElementById("toggle-editor");
  const toggleThemeBtn = document.getElementById("toggle-theme");
  const toggleSyncBtn = document.getElementById("toggle-sync");
  const copyBtn = document.getElementById("copy-html");
  const downloadBtn = document.getElementById("download");

  // ── Rendering ─────────────────────────────────────────────
  function render() {
    const dirty = marked.parse(editor.value);
    preview.innerHTML = DOMPurify.sanitize(dirty);
    updateStats();
  }

  function updateStats() {
    const text = editor.value;
    const words = (text.match(/\S+/g) || []).length;
    stats.textContent = `${words} word${words === 1 ? "" : "s"} · ${text.length} chars`;
  }

  // Debounce rendering so large documents stay responsive.
  let renderTimer = null;
  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 120);
  }

  // ── View mode (editor / split / preview) ──────────────────
  function setView(mode) {
    body.dataset.view = mode;
    save(STORAGE.view, mode);

    viewModes.querySelectorAll(".segmented__btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.mode === mode);
    });

    const editorHidden = mode === "preview";
    toggleEditorBtn.textContent = editorHidden ? "Show editor" : "Hide editor";
    toggleEditorBtn.setAttribute("aria-pressed", String(editorHidden));
  }

  // ── Theme ─────────────────────────────────────────────────
  function setTheme(theme) {
    body.dataset.theme = theme;
    save(STORAGE.theme, theme);

    const dark = theme === "dark";
    document.getElementById("md-light").disabled = dark;
    document.getElementById("md-dark").disabled = !dark;
    document.getElementById("hljs-light").disabled = dark;
    document.getElementById("hljs-dark").disabled = !dark;
    toggleThemeBtn.textContent = dark ? "☀️" : "🌙";
  }

  // ── Resizable divider ─────────────────────────────────────
  function setSplit(percent) {
    const clamped = Math.min(80, Math.max(20, percent));
    editorPane.style.setProperty("--split", clamped + "%");
    save(STORAGE.split, String(clamped));
  }

  (function enableDividerDrag() {
    let dragging = false;
    const workbench = document.getElementById("workbench");

    function onMove(clientX) {
      const rect = workbench.getBoundingClientRect();
      setSplit(((clientX - rect.left) / rect.width) * 100);
    }

    divider.addEventListener("mousedown", (e) => {
      dragging = true;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      e.preventDefault();
    });
    window.addEventListener("mousemove", (e) => { if (dragging) onMove(e.clientX); });
    window.addEventListener("mouseup", () => {
      dragging = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    });

    // Keyboard accessibility for the separator.
    divider.addEventListener("keydown", (e) => {
      const current = parseFloat(getComputedStyle(editorPane).flexBasis) /
        workbench.getBoundingClientRect().width * 100;
      if (e.key === "ArrowLeft") { setSplit(current - 3); e.preventDefault(); }
      if (e.key === "ArrowRight") { setSplit(current + 3); e.preventDefault(); }
    });
  })();

  // ── Synced scrolling (editor ↔ preview) in split view ─────
  // Toggleable: when off, the two panes scroll independently.
  let scrollSyncEnabled = true;
  function setScrollSync(on) {
    scrollSyncEnabled = on;
    save(STORAGE.sync, on ? "on" : "off");
    toggleSyncBtn.setAttribute("aria-pressed", String(on));
    toggleSyncBtn.title = on
      ? "Synced scrolling is on — click to turn off"
      : "Synced scrolling is off — click to turn on";
  }

  (function enableScrollSync() {
    let lock = null; // which side initiated the current scroll
    function ratio(el) {
      const max = el.scrollHeight - el.clientHeight;
      return max > 0 ? el.scrollTop / max : 0;
    }
    function apply(el, r) {
      const max = el.scrollHeight - el.clientHeight;
      el.scrollTop = r * max;
    }
    editor.addEventListener("scroll", () => {
      if (!scrollSyncEnabled || body.dataset.view !== "split" || lock === "preview") return;
      lock = "editor";
      apply(previewScroll, ratio(editor));
      requestAnimationFrame(() => (lock = null));
    });
    previewScroll.addEventListener("scroll", () => {
      if (!scrollSyncEnabled || body.dataset.view !== "split" || lock === "editor") return;
      lock = "preview";
      apply(editor, ratio(previewScroll));
      requestAnimationFrame(() => (lock = null));
    });
  })();

  // ── Export helpers ────────────────────────────────────────
  async function copyHtml() {
    try {
      await navigator.clipboard.writeText(preview.innerHTML);
      flash(copyBtn, "Copied!");
    } catch {
      flash(copyBtn, "Copy failed");
    }
  }

  function downloadHtml() {
    const theme = body.dataset.theme;
    const doc = `<!DOCTYPE html>
<html lang="en" data-theme="${theme}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Document</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/github-markdown-css@5.5.1/github-markdown-${theme}.min.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github${theme === "dark" ? "-dark" : ""}.min.css">
<style>
  body { margin: 0; background: ${theme === "dark" ? "#0d1117" : "#fff"}; }
  .markdown-body { max-width: 980px; margin: 0 auto; padding: 40px 24px; }
</style>
</head>
<body class="markdown-body">
${preview.innerHTML}
</body>
</html>`;
    const blob = new Blob([doc], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "document.html";
    a.click();
    URL.revokeObjectURL(url);
    flash(downloadBtn, "Saved!");
  }

  function flash(btn, msg) {
    const original = btn.textContent;
    btn.textContent = msg;
    btn.disabled = true;
    setTimeout(() => { btn.textContent = original; btn.disabled = false; }, 1100);
  }

  // ── Storage helpers ───────────────────────────────────────
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }
  function load(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  // ── Wire up events ────────────────────────────────────────
  editor.addEventListener("input", () => {
    save(STORAGE.doc, editor.value);
    scheduleRender();
  });

  // Tab inserts two spaces instead of leaving the editor.
  editor.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const { selectionStart: s, selectionEnd: end } = editor;
    editor.value = editor.value.slice(0, s) + "  " + editor.value.slice(end);
    editor.selectionStart = editor.selectionEnd = s + 2;
    save(STORAGE.doc, editor.value);
    scheduleRender();
  });

  viewModes.addEventListener("click", (e) => {
    const btn = e.target.closest(".segmented__btn");
    if (btn) setView(btn.dataset.mode);
  });

  // The headline button: hide the editor → preview only, and back.
  toggleEditorBtn.addEventListener("click", () => {
    setView(body.dataset.view === "preview" ? "split" : "preview");
  });

  toggleThemeBtn.addEventListener("click", () => {
    setTheme(body.dataset.theme === "dark" ? "light" : "dark");
  });

  toggleSyncBtn.addEventListener("click", () => setScrollSync(!scrollSyncEnabled));

  copyBtn.addEventListener("click", copyHtml);
  downloadBtn.addEventListener("click", downloadHtml);

  // Keyboard shortcuts.
  window.addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === "\\") { e.preventDefault(); toggleEditorBtn.click(); }
    if (mod && e.shiftKey && e.key.toLowerCase() === "l") { e.preventDefault(); toggleThemeBtn.click(); }
  });

  // ── Init ──────────────────────────────────────────────────
  (function init() {
    const savedDoc = load(STORAGE.doc);
    editor.value = savedDoc !== null ? savedDoc : SAMPLE;

    const savedSplit = load(STORAGE.split);
    if (savedSplit) editorPane.style.setProperty("--split", savedSplit + "%");

    setTheme(load(STORAGE.theme) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

    // Synced scrolling is on unless the user turned it off before.
    setScrollSync(load(STORAGE.sync) !== "off");

    // A ?view=editor|split|preview query param deep-links a view mode.
    const urlView = new URLSearchParams(location.search).get("view");
    const valid = ["editor", "split", "preview"];
    setView(valid.includes(urlView) ? urlView : load(STORAGE.view) || "split");
    render();
  })();
})();
