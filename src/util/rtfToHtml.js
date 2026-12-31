const SKIPPED_DESTINATIONS = new Set([
  "annotation",
  "colortbl",
  "datastore",
  "filetbl",
  "fldinst",
  "fonttbl",
  "footer",
  "footerf",
  "footerl",
  "footerr",
  "header",
  "headerf",
  "headerl",
  "headerr",
  "info",
  "listoverridetable",
  "listtable",
  "object",
  "pict",
  "revtbl",
  "stylesheet",
  "xmlattr",
  "xmlclose",
  "xmlname",
  "xmlopen"
]);

const CP1252 = new TextDecoder("windows-1252");

function getColorTable(rtf) {
  const match = rtf.match(/\{\\colortbl\b([^{}]*)\}/);
  if (!match) return [];

  return match[1].split(";").slice(1).map(entry => {
    const red = entry.match(/\\red(\d+)/);
    const green = entry.match(/\\green(\d+)/);
    const blue = entry.match(/\\blue(\d+)/);
    if (!red && !green && !blue) return null;

    return `rgb(${red ? Number(red[1]) : 0},${green ? Number(green[1]) : 0},${blue ? Number(blue[1]) : 0})`;
  });
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function createState() {
  return {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    hidden: false,
    fontSize: 24,
    alignment: "left",
    color: 0,
    highlight: 0,
    spaceAfter: null,
    unicodeFallback: 1
  };
}

function styleFor(state, colorTable) {
  const styles = [];
  if (state.bold) styles.push("font-weight:bold");
  if (state.italic) styles.push("font-style:italic");
  if (state.underline || state.strike) {
    const decorations = [];
    if (state.underline) decorations.push("underline");
    if (state.strike) decorations.push("line-through");
    styles.push(`text-decoration:${decorations.join(" ")}`);
  }
  if (state.fontSize !== 24) styles.push(`font-size:${state.fontSize / 2}pt`);
  const color = colorTable[state.color - 1];
  const highlight = colorTable[state.highlight - 1];
  if (color) styles.push(`color:${color}`);
  if (highlight) styles.push(`background-color:${highlight}`);
  return styles.join(";");
}

/**
 * Converts common RTF text and formatting controls into safe HTML.
 * The output includes text only; embedded RTF HTML, scripts, and objects are ignored.
 * @param {string} rtf
 */
export function rtfToHtml(rtf) {
  const colorTable = getColorTable(rtf);
  const groups = [{
    state: createState(),
    skip: false,
    atStart: true,
    ignorable: false
  }];
  const paragraphs = [];
  let state = groups[0].state;
  let paragraphAlignment = state.alignment;
  let paragraphSpaceAfter = state.spaceAfter;
  let runStyle = "";
  let runText = "";
  let paragraphParts = [];
  let fallbackToSkip = 0;
  let binaryToSkip = 0;

  function flushRun() {
    if (!runText) return;
    const text = escapeHtml(runText);
    paragraphParts.push(runStyle ? `<span style="${runStyle}">${text}</span>` : text);
    runText = "";
  }

  function appendCharacter(character) {
    if (fallbackToSkip > 0) {
      fallbackToSkip--;
      return;
    }

    if (groups[groups.length - 1].skip || state.hidden) return;
    const nextStyle = styleFor(state, colorTable);
    if (runText && nextStyle !== runStyle) flushRun();
    runStyle = nextStyle;
    runText += character;
  }

  function flushParagraph(force = false) {
    flushRun();
    if (!paragraphParts.length && !force) return;
    const marginBottom = paragraphSpaceAfter === null
      ? "0"
      : `${paragraphSpaceAfter / 20}pt`;
    paragraphs.push(`<p style="text-align:${paragraphAlignment};margin-bottom:${marginBottom}">${paragraphParts.join("")}</p>`);
    paragraphParts = [];
  }

  function setAlignment(alignment) {
    flushRun();
    state.alignment = alignment;
    paragraphAlignment = alignment;
  }

  function handleControlWord(word, parameter) {
    const group = groups[groups.length - 1];
    if (group.atStart) {
      group.atStart = false;
      if (group.ignorable || SKIPPED_DESTINATIONS.has(word)) {
        group.skip = true;
      }
    }

    if (group.skip) return;

    const enabled = parameter !== 0;
    switch (word) {
      case "b":
        flushRun();
        state.bold = enabled;
        break;
      case "i":
        flushRun();
        state.italic = enabled;
        break;
      case "ul":
      case "uld":
      case "uldb":
      case "ulw":
        flushRun();
        state.underline = enabled;
        break;
      case "ulnone":
        flushRun();
        state.underline = false;
        break;
      case "strike":
        flushRun();
        state.strike = enabled;
        break;
      case "v":
        flushRun();
        state.hidden = enabled;
        break;
      case "fs":
        if (parameter !== null && parameter > 0) {
          flushRun();
          state.fontSize = parameter;
        }
        break;
      case "cf":
        if (parameter !== null && parameter >= 0) {
          flushRun();
          state.color = parameter;
        }
        break;
      case "highlight":
      case "cb":
        if (parameter !== null && parameter >= 0) {
          flushRun();
          state.highlight = parameter;
        }
        break;
      case "sa":
        if (parameter !== null && parameter >= 0) {
          flushRun();
          state.spaceAfter = parameter;
          paragraphSpaceAfter = parameter;
        }
        break;
      case "uc":
        if (parameter !== null && parameter >= 0) state.unicodeFallback = parameter;
        break;
      case "u":
        if (parameter !== null) {
          appendCharacter(String.fromCharCode(parameter < 0 ? parameter + 65536 : parameter));
          fallbackToSkip = state.unicodeFallback;
        }
        break;
      case "par":
        flushParagraph(true);
        paragraphAlignment = state.alignment;
        break;
      case "line":
        appendCharacter("\n");
        break;
      case "tab":
        appendCharacter("\t");
        break;
      case "page":
        flushParagraph(true);
        paragraphAlignment = state.alignment;
        break;
      case "ql":
        setAlignment("left");
        break;
      case "qc":
        setAlignment("center");
        break;
      case "qr":
        setAlignment("right");
        break;
      case "qj":
        setAlignment("justify");
        break;
      case "plain":
        flushRun();
        state.bold = false;
        state.italic = false;
        state.underline = false;
        state.strike = false;
        state.hidden = false;
        state.fontSize = 24;
        state.color = 0;
        state.highlight = 0;
        break;
      case "pard":
        setAlignment("left");
        state.spaceAfter = null;
        paragraphSpaceAfter = null;
        break;
      case "bin":
        binaryToSkip = Math.max(0, parameter || 0);
        break;
      case "emdash":
        appendCharacter("\u2014");
        break;
      case "endash":
        appendCharacter("\u2013");
        break;
      case "emspace":
        appendCharacter("\u2003");
        break;
      case "enspace":
        appendCharacter("\u2002");
        break;
      case "bullet":
        appendCharacter("\u2022");
        break;
      case "lquote":
        appendCharacter("\u2018");
        break;
      case "rquote":
        appendCharacter("\u2019");
        break;
      case "ldblquote":
        appendCharacter("\u201c");
        break;
      case "rdblquote":
        appendCharacter("\u201d");
        break;
    }
  }

  for (let i = 0; i < rtf.length; i++) {
    const character = rtf[i];
    const group = groups[groups.length - 1];

    if (binaryToSkip > 0) {
      binaryToSkip--;
      continue;
    }

    if (character === "{") {
      groups.push({
        state: { ...state },
        skip: group.skip,
        atStart: true,
        ignorable: false
      });
      state = groups[groups.length - 1].state;
    } else if (character === "}") {
      if (groups.length > 1) {
        flushRun();
        groups.pop();
        state = groups[groups.length - 1].state;
        paragraphAlignment = state.alignment;
        paragraphSpaceAfter = state.spaceAfter;
      }
    } else if (character === "\\") {
      const next = rtf[++i];
      if (next === undefined) break;

      if (/[a-zA-Z]/.test(next)) {
        let word = next;
        while (i + 1 < rtf.length && /[a-zA-Z]/.test(rtf[i + 1])) {
          word += rtf[++i];
        }

        let parameter = null;
        if (rtf[i + 1] === "-" || /[0-9]/.test(rtf[i + 1] || "")) {
          const parameterStart = i + 1;
          i++;
          while (i + 1 < rtf.length && /[0-9]/.test(rtf[i + 1])) i++;
          parameter = Number(rtf.slice(parameterStart, i + 1));
        }
        if (rtf[i + 1] === " ") i++;
        handleControlWord(word, parameter);
      } else if (next === "'") {
        const hex = rtf.slice(i + 1, i + 3);
        if (/^[0-9a-f]{2}$/i.test(hex)) {
          appendCharacter(CP1252.decode(Uint8Array.of(Number.parseInt(hex, 16))));
          i += 2;
        }
      } else if (next === "*") {
        group.ignorable = true;
      } else if (next === "\\" || next === "{" || next === "}") {
        appendCharacter(next);
      } else if (next === "~") {
        appendCharacter("\u00a0");
      } else if (next === "_") {
        appendCharacter("\u2011");
      } else if (next === "-") {
        appendCharacter("");
      }
    } else if (character === "\r" || character === "\n") {
      continue;
    } else {
      if (group.atStart && !/\s/.test(character)) group.atStart = false;
      appendCharacter(character);
    }
  }

  flushParagraph();
  return `<!doctype html><html><head><meta charset="utf-8"><style>
body{font-family:Arial,sans-serif;font-size:12pt;overflow-wrap:anywhere}
p{white-space:pre-wrap;margin:0}
</style></head><body>${paragraphs.join("")}</body></html>`;
}
