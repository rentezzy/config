import { readFileSync, writeFileSync } from "node:fs";

const here = new URL(".", import.meta.url).pathname;
const [fontPath = `${here}geist-mono.woff2`, outPath = `${here}e2e.json`] = process.argv.slice(2);
const font = readFileSync(fontPath).toString("base64");

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function field(color, opacity) {
  const w = 480;
  const h = 240;
  const rects = [];
  for (let y = 0; y < h; y += 6) {
    let x = Math.floor(rand() * 40);
    while (x < w) {
      const len = 12 + Math.floor(rand() * rand() * 220);
      const end = Math.min(w, x + len);
      rects.push(`M${x} ${y}h${end - x}`);
      x = end + 6 + Math.floor(rand() * 60);
    }
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'><path d='${rects.join("")}' stroke='${color}' stroke-opacity='${opacity}' stroke-width='1' transform='translate(0 .5)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}")`;
}

function dither(color, opacity) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='2' height='2' shape-rendering='crispEdges'><rect width='1' height='1' fill='${color}' fill-opacity='${opacity}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}")`;
}

const fieldDark = field("#1a5fff", 0.22);
const fieldLight = field("#1a5fff", 0.16);
const ditherDark = dither("#1a5fff", 0.45);
const ditherLight = dither("#1a5fff", 0.3);

const mono = `"e2e Geist Mono", "Geist Mono", "JetBrains Mono", "SF Mono", ui-monospace, Menlo, Consolas, monospace`;

const css = `
@font-face {
  font-family: "e2e Geist Mono";
  src: url("data:font/woff2;base64,${font}") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: block;
}

:root {
  --radius: 0px;
  --control-radius: 0px;
  --font-sans: ${mono};
  --font-mono: ${mono};
  --glass-blur: 0px;
  --glass-opacity: 100%;
  --glass-saturation: 1;
  --surface-grain: none;
  --shadow-composer: none;
}

.dark {
  --app-scrollbar-thumb: #2e2e2e;
  --app-scrollbar-thumb-hover: #1a5fff;
  --success: #64ff9d;
  --success-foreground: #64ff9d;
  --info: #1a5fff;
  --info-foreground: #88b0ff;
  --diff-addition: #64ff9d;
  --diff-addition-foreground: #64ff9d;
  --diff-deletion: #ff2d6a;
  --diff-deletion-foreground: #ff7ea1;
}

:root:not(.dark) {
  --app-scrollbar-thumb: #c8c8c8;
  --app-scrollbar-thumb-hover: #1a5fff;
  --success: #007139;
  --success-foreground: #007139;
  --info: #0032a8;
  --info-foreground: #0032a8;
  --diff-addition: #007139;
  --diff-addition-foreground: #007139;
  --diff-deletion: #d00045;
  --diff-deletion-foreground: #a10036;
}

*, *::before, *::after {
  border-radius: 0 !important;
}

body {
  font-feature-settings: "liga" 0, "calt" 0;
}

::selection {
  background: #1a5fff;
  color: #fff;
}

[data-slot="project-monogram"] svg rect {
  rx: 0;
  ry: 0;
}

svg.lucide {
  stroke-width: 1.5;
  stroke-linecap: square;
  stroke-linejoin: miter;
}

[data-workspace-area="conversation"] {
  background:
    linear-gradient(to bottom, transparent 0, var(--background) 280px),
    ${fieldDark} 0 0 / 480px 240px repeat-x,
    var(--background) !important;
}
:root:not(.dark) [data-workspace-area="conversation"] {
  background:
    linear-gradient(to bottom, transparent 0, var(--background) 280px),
    ${fieldLight} 0 0 / 480px 240px repeat-x,
    var(--background) !important;
}

[data-chat-header] {
  border-bottom: 1px solid var(--border);
}

[data-thread-item] [aria-current="page"] {
  background-image: ${ditherDark} !important;
  background-size: 2px 2px !important;
  box-shadow: inset 2px 0 0 #1a5fff !important;
}
:root:not(.dark) [data-thread-item] [aria-current="page"] {
  background-image: ${ditherLight} !important;
}

[data-user-message-bubble] {
  border: 1px solid var(--border) !important;
  box-shadow: inset 2px 0 0 #1a5fff !important;
}

[data-slot="composer-host"] {
  --chat-composer-outline: var(--border);
  --chat-composer-contrast-outline: var(--border);
  --chat-composer-highlight: transparent;
  box-shadow: none !important;
}
[data-slot="composer-host"]:focus-within {
  --chat-composer-outline: #1a5fff;
  --chat-composer-contrast-outline: #1a5fff;
  box-shadow: 4px 4px 0 0 rgb(26 95 255 / 0.25) !important;
}

[data-slot="input"],
[data-slot="select-trigger"] {
  box-shadow: none !important;
}
[data-slot="input"]:hover,
[data-slot="select-trigger"]:hover {
  border-color: #686868 !important;
}
:root:not(.dark) [data-slot="input"]:hover,
:root:not(.dark) [data-slot="select-trigger"]:hover {
  border-color: #434343 !important;
}
[data-slot="input"]:focus-within,
[data-slot="select-trigger"]:focus-visible {
  border-color: #1a5fff !important;
}

[data-slot="sidebar-inner"] {
  background-image:
    linear-gradient(to top, color-mix(in srgb, var(--sidebar) 55%, transparent) 0, var(--sidebar) 96px),
    ${fieldDark} !important;
  background-repeat: no-repeat, repeat-x !important;
  background-position: bottom left, bottom left !important;
  background-size: 100% 100%, 480px 240px !important;
}
:root:not(.dark) [data-slot="sidebar-inner"] {
  background-image:
    linear-gradient(to top, color-mix(in srgb, var(--sidebar) 55%, transparent) 0, var(--sidebar) 96px),
    ${fieldLight} !important;
}

[data-slot="button"] {
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
  text-transform: lowercase;
}

[data-slot="dialog-popup"],
[data-slot="popover-popup"],
[data-slot="menu-popup"],
[data-slot="tooltip-popup"] {
  border: 1px solid #434343 !important;
  box-shadow: 6px 6px 0 0 rgb(0 0 0 / 0.6) !important;
}
:root:not(.dark) [data-slot="dialog-popup"],
:root:not(.dark) [data-slot="popover-popup"],
:root:not(.dark) [data-slot="menu-popup"],
:root:not(.dark) [data-slot="tooltip-popup"] {
  border-color: #c8c8c8 !important;
  box-shadow: 6px 6px 0 0 rgb(0 50 168 / 0.12) !important;
}

.chat-markdown a {
  color: #558cff;
  text-decoration: underline;
  text-underline-offset: 3px;
  text-decoration-thickness: 1px;
}
:root:not(.dark) .chat-markdown a {
  color: #0032a8;
}
.chat-markdown blockquote {
  border-left: 2px solid #1a5fff !important;
  background-color: rgb(26 95 255 / 0.06);
  padding: 0.45rem 0.85rem;
}
.chat-markdown :not(pre) > code {
  border: 1px solid var(--border);
  padding: 0.05em 0.35em;
}
.chat-markdown h1,
.chat-markdown h2,
.chat-markdown h3 {
  font-weight: 500;
  letter-spacing: -0.01em;
}
.chat-markdown hr {
  border: 0;
  height: 1px;
  background: repeating-linear-gradient(to right, var(--border) 0 4px, transparent 4px 8px);
}

.chat-markdown-codeblock {
  border: 1px solid var(--border) !important;
}
`.trim();

const dark = {
  canvas: "#000000",
  chrome: "#000000",
  toolbar: "#000000",
  toolbarForeground: "#f7f7f7",
  toolbarBorder: "#1f1f1f",
  toolbarControl: "#0e0e0e",
  toolbarControlForeground: "#dfdfdf",
  toolbarControlHover: "#1c1c1c",
  surface: "#0a0a0a",
  surfaceRaised: "#101010",
  surfaceOverlay: "#0c0c0c",
  text: "#f2f2f2",
  textMuted: "#8d8d8d",
  border: "#303030",
  input: "#343434",
  focus: "#1a5fff",
  accent: "#1a5fff",
  accentForeground: "#ffffff",
  secondary: "#161616",
  secondaryForeground: "#dfdfdf",
  muted: "#141414",
  mutedForeground: "#8d8d8d",
  placeholder: "#5c5c5c",
  secondaryLabel: "#b1b1b1",
  iconMuted: "#7a7a7a",
  error: "#ff2d6a",
  errorForeground: "#ff7ea1",
  errorSurface: "#2a0012",
  warning: "#ffc23d",
  warningForeground: "#ffd77a",
  warningSurface: "#261b00",
  update: "#64ff9d",
  updateForeground: "#64ff9d",
  updateSurface: "#00220f",
  accentSurface: "#00124c",
  accentSurfaceForeground: "#cfe0ff",
  messageSurface: "#121212",
  messageForeground: "#f2f2f2",
  messageAction: "#1a5fff",
  messageActionForeground: "#ffffff",
  messageActionHover: "#3d78ff",
  codeBackground: "#0a0a0a",
  codeForeground: "#dfdfdf",
  searchMatchBackground: "#012177",
  searchMatchForeground: "#cfe0ff",
  searchMatchActiveBackground: "#1a5fff",
  searchMatchActiveForeground: "#ffffff",
  sidebar: "#000000",
  sidebarForeground: "#dfdfdf",
  sidebarMutedForeground: "#7a7a7a",
  sidebarControlSurface: "#0e0e0e",
  sidebarRowHover: "#0e0e0e",
  sidebarRowActive: "#141414",
  sidebarRowSelected: "#00124c",
  sidebarBorder: "#1c1c1c",
  terminalBackground: "#000000",
  terminalForeground: "#dfdfdf",
  terminalCursor: "#1a5fff",
  terminalSelection: "#0032a8",
  terminalScrollbar: "#262626",
  terminalScrollbarHover: "#434343",
};

const light = {
  canvas: "#f7f7f7",
  chrome: "#f7f7f7",
  toolbar: "#f7f7f7",
  toolbarForeground: "#000000",
  toolbarBorder: "#dfdfdf",
  toolbarControl: "#ededed",
  toolbarControlForeground: "#1c1c1c",
  toolbarControlHover: "#e2e2e2",
  surface: "#f0f0f0",
  surfaceRaised: "#ffffff",
  surfaceOverlay: "#ffffff",
  text: "#111111",
  textMuted: "#5e5e5e",
  border: "#d6d6d6",
  input: "#c8c8c8",
  focus: "#1a5fff",
  accent: "#1a5fff",
  accentForeground: "#ffffff",
  secondary: "#e9e9e9",
  secondaryForeground: "#1c1c1c",
  muted: "#ebebeb",
  mutedForeground: "#5e5e5e",
  placeholder: "#9a9a9a",
  secondaryLabel: "#434343",
  iconMuted: "#686868",
  error: "#d00045",
  errorForeground: "#a10036",
  errorSurface: "#ffe8ef",
  warning: "#b37400",
  warningForeground: "#7a4f00",
  warningSurface: "#fff4dc",
  update: "#007139",
  updateForeground: "#007139",
  updateSurface: "#e8ffed",
  accentSurface: "#e6eeff",
  accentSurfaceForeground: "#0032a8",
  messageSurface: "#ebebeb",
  messageForeground: "#000000",
  messageAction: "#1a5fff",
  messageActionForeground: "#ffffff",
  messageActionHover: "#0032a8",
  codeBackground: "#efefef",
  codeForeground: "#1c1c1c",
  searchMatchBackground: "#cfe0ff",
  searchMatchForeground: "#00124c",
  searchMatchActiveBackground: "#1a5fff",
  searchMatchActiveForeground: "#ffffff",
  sidebar: "#efefef",
  sidebarForeground: "#000000",
  sidebarMutedForeground: "#686868",
  sidebarControlSurface: "#e6e6e6",
  sidebarRowHover: "#e6e6e6",
  sidebarRowActive: "#dedede",
  sidebarRowSelected: "#dce8ff",
  sidebarBorder: "#dcdcdc",
  terminalBackground: "#f7f7f7",
  terminalForeground: "#1c1c1c",
  terminalCursor: "#1a5fff",
  terminalSelection: "#cfe0ff",
  terminalScrollbar: "#c8c8c8",
  terminalScrollbarHover: "#8d8d8d",
};

const theme = {
  name: "e2e",
  appearance: "dark",
  canvas: "#000000",
  accent: "#1a5fff",
  colors: dark,
  variants: { light },
  css,
};

writeFileSync(outPath, JSON.stringify(theme, null, 2));
console.log(`css chars: ${css.length}`);
