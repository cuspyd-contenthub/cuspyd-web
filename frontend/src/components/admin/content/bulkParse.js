/**
 * Parses pasted MCQs. Format (blank line between questions):
 *
 *   1. Which cement bonds chemically to enamel?
 *   A) Zinc phosphate
 *   *B) Glass ionomer
 *   C) Zinc oxide eugenol
 *   D) Composite resin
 *   Explanation: GIC chelates calcium in enamel and dentine.
 *
 * The correct option is marked with "*" before the letter or at the end of the line.
 * Numbering like "1." / "Q1." / "Q1)" before the stem is dropped. Options may use "A)", "A." or "(A)".
 * Returns [{ stem, options, answerIndex, explanation, errors: [] }].
 */
export function parseBulkMcqs(text) {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const stem = [];
    const options = [];
    const explanation = [];
    let answerIndex = -1;
    let section = "stem";

    for (const raw of block.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const opt = line.match(/^(\*)?\s*\(?([A-Fa-f])[).:]\s+(.*)$/);
      const exp = line.match(/^(?:explanation|answer explanation|exp)\s*[:-]\s*(.*)$/i);
      if (exp) {
        section = "explanation";
        if (exp[1]) explanation.push(exp[1]);
      } else if (opt && section !== "explanation") {
        section = "options";
        let body = opt[3].trim();
        let correct = Boolean(opt[1]);
        if (/\s*\*$/.test(body)) {
          correct = true;
          body = body.replace(/\s*\*$/, "");
        }
        if (correct) answerIndex = options.length;
        options.push(body);
      } else if (section === "stem") {
        stem.push(stem.length ? line : line.replace(/^(?:Q\s*)?\d+\s*[.)]\s*/i, ""));
      } else if (section === "options" && options.length) {
        options[options.length - 1] += ` ${line}`;
      } else {
        explanation.push(line);
      }
    }

    const q = { stem: stem.join(" "), options, answerIndex, explanation: explanation.join(" "), errors: [] };
    if (!q.stem) q.errors.push("Missing question text");
    if (options.length < 2) q.errors.push("Needs at least 2 options");
    if (options.length > 6) q.errors.push("At most 6 options");
    if (answerIndex < 0) q.errors.push("Mark the correct option with *");
    return q;
  });
}

export const BULK_EXAMPLE = `1. Which cement bonds chemically to tooth structure?
A) Zinc phosphate
*B) Glass ionomer cement
C) Zinc oxide eugenol
D) Composite resin
Explanation: GIC chelates calcium ions in enamel and dentine.

2. Setting reaction of zinc phosphate cement is:
A) Addition polymerisation
B) Condensation
C) Acid–base reaction *
D) Free-radical polymerisation
Explanation: Phosphoric acid reacts with zinc oxide.`;
