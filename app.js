"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)],
  root = document.documentElement;
let timer;
function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => $("#toast").classList.remove("show"), 2800);
}
$(".git").setAttribute("aria-label", "View source on GitHub");
$("summary").setAttribute("aria-label", "More tools");
const storageKey = document.body.className + "-theme";
try {
  root.dataset.theme = localStorage.getItem(storageKey) || root.dataset.theme;
} catch {}
$("#theme").onclick = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(storageKey, root.dataset.theme);
  } catch {}
};
document.addEventListener("click", (e) => {
  if (!e.target.closest("details")) $("details").open = false;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("details").open = false;
});
function download(blob, name) {
  if (!blob) return toast("Export failed. Try a smaller file.");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Clipboard blocked. Select and copy manually.");
  }
}
function files(load) {
  let picker = $("#file");
  picker.onchange = () => {
    if (picker.files[0]) load(picker.files[0]);
    picker.value = "";
  };
  document.ondragover = (e) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      root.classList.add("drag");
    }
  };
  document.ondragleave = (e) => {
    if (!e.relatedTarget) root.classList.remove("drag");
  };
  document.ondrop = (e) => {
    root.classList.remove("drag");
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      load(e.dataTransfer.files[0]);
    }
  };
}

const raw = $("#raw"),
  out = $("#clean");
const example = `## A little **spring cleaning**

That   article you copied from a PDF
has some    awkward line breaks.


- **Extra spaces** are everywhere.
- [Markdown links](https://example.org) clutter the page.
- Even the “quotes”   don’t match.`;
const rules = [
  ["Extra spaces", (s) => s.replace(/[ \t\u00a0\u200b]+/g, " ").replace(/^ +| +$/gm, "")],
  [
    "Blank lines",
    (s) =>
      s
        .replace(/^[ \t]+$/gm, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
  ],
  [
    "Line breaks",
    (s) =>
      s
        .replace(/(\p{L})-\n(?=\p{Ll})/gu, "$1")
        .replace(/([^\n])\n(?!\n|\s*(?:[-*+•>#]|\d+[.)])\s?)/g, "$1 "),
  ],
  [
    "Markdown",
    (s) =>
      s
        .replace(/^ {0,3}(?:#{1,6}\s+|> ?)/gm, "")
        .replace(/^[ \t]*[-+*] /gm, (m) => m.replace(/[-+*] /, "• "))
        .replace(/!?\[([^\]\n]*)\]\([^\n)]*\)/g, "$1")
        .replace(/(\*\*|__|~~|\x60)([^\n]+?)\1/g, "$2")
        .replace(/(^|\s)([*_])([^\s\n].*?)\2(?=\W|$)/gm, "$1$3"),
  ],
  ["Smart quotes", (s) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")],
  [
    "Duplicates",
    (s) => {
      let seen = new Set();
      return s
        .split("\n")
        .filter((l) => !l || (!seen.has(l) && seen.add(l)))
        .join("\n");
    },
  ],
];
for (let [title] of rules) {
  let label = document.createElement("label"),
    box = document.createElement("input");
  box.type = "checkbox";
  box.checked = title !== "Duplicates";
  box.onchange = update;
  label.append(box, title);
  $("#rules").append(label);
}
const boxes = all("#rules input");
function stats(s) {
  return (s.match(/\S+/g) || []).length + " words · " + s.length + " chars";
}
function update() {
  let s = raw.value;
  if (s.length > 2000000) {
    out.value = "";
    $("#status").textContent = "Over 2M characters";
    $("#copy").disabled = $("#download").disabled = true;
    $("#clear").disabled = false;
    $("#before").textContent = $("#after").textContent = "";
    return;
  }
  out.value = rules.reduce((t, r, i) => (boxes[i].checked ? r[1](t) : t), s);
  $("#before").textContent = stats(s);
  $("#after").textContent = stats(out.value);
  $("#status").textContent = !s ? "Waiting for text" : s === out.value ? "Unchanged" : "✓ Cleaned";
  $("#copy").disabled = $("#download").disabled = !out.value;
  $("#clear").disabled = !s;
}
function set(s) {
  raw.value = s;
  update();
}
raw.oninput = update;
raw.onpaste = (e) => {
  if (raw.value === example && e.clipboardData.getData("text/plain")) raw.select();
};
$("#reset").onclick = () => {
  boxes.forEach((b, i) => (b.checked = i < 5));
  update();
};
let previous = "";
$("#clear").onclick = () => {
  previous = raw.value;
  set("");
  raw.focus();
  toast("Cleared · Ctrl / Cmd + Z to restore");
};
document.onkeydown = (e) => {
  if (e.ctrlKey || e.metaKey) {
    if (e.key === "Enter") $("#copy").click();
    if (!raw.value && previous && e.key.toLowerCase() === "z") {
      e.preventDefault();
      set(previous);
      previous = "";
    }
  }
};
$("#sample").onclick = () => {
  if (!raw.value || raw.value === example || confirm("Replace the current text with an example?"))
    set(example);
};
$("#paste").onclick = async () => {
  try {
    let s = await navigator.clipboard.readText();
    if (s) set(s);
    else toast("Clipboard contains no text");
  } catch {
    raw.focus();
    toast("Use Ctrl / Cmd + V to paste");
  }
};
$("#copy").onclick = () => copy(out.value);
$("#download").onclick = () => download(new Blob([out.value], { type: "text/plain" }), "clean.txt");
files(async (f) => {
  if (f.size > 2000000 || !/\.(txt|md|csv)$/i.test(f.name))
    return toast("Choose a TXT, MD or CSV file up to 2 MB");
  try {
    set(await f.text());
  } catch {
    toast("Could not read this file");
  }
});
set(example);
raw.onfocus = () => {
  if (raw.value === example) requestAnimationFrame(() => raw.select());
};

if (location.hash === "#pdf") {
  boxes.forEach((b, i) => (b.checked = i < 3));
  set(
    "The first chapter explores how\nsmall changes to the way we\nread can improve comprehen-\nsion.\n\n\nStart with    one page at a time.",
  );
}
if (location.hash === "#list") {
  boxes.forEach((b, i) => (b.checked = [0, 5].includes(i)));
  set("Olive oil\nLemons\nSea salt\nOlive oil\nFresh basil\nLemons");
}
if (location.hash === "#blank") set("");
