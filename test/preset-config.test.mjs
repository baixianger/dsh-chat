import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The preset picker and the agent-preset settings card print `description`
// verbatim and fall back to a localized "No description" line when it is
// absent, so an empty string here is a user-visible regression.
// The shipped composition uses a small, fixed YAML shape, so a targeted
// indentation parser keeps this check free of a YAML dependency.
const patch = readFileSync(new URL("../cordis.patch.yml", import.meta.url), "utf8");

function presetEntries(text) {
  const entries = [];
  let current;
  for (const line of text.split(/\r?\n/)) {
    const head = /^ {4}- id: (\S+)\s*$/.exec(line);
    if (head !== null) { current = { entry: head[1], config: {} }; entries.push(current); continue; }
    if (current === undefined) continue;
    if (/^ {1,3}\S/.test(line) || /^ {4}\S/.test(line)) { current = undefined; continue; }
    const pair = /^ {8}([A-Za-z]+):(?: (.*))?$/.exec(line);
    if (pair !== null) current.config[pair[1]] = (pair[2] ?? "").trim();
  }
  return entries;
}

const presets = Object.fromEntries(
  presetEntries(patch).map((item) => [item.config.id ?? item.entry, item.config])
);

for (const id of ["team-agent"]) {
  test(`preset ${id} advertises a name and a description`, () => {
    const preset = presets[id];
    assert.ok(preset !== undefined, `missing preset ${id}`);
    assert.match(preset.name, /^[A-Za-z][A-Za-z ]+$/);
    assert.equal(typeof preset.description, "string");
    assert.ok(preset.description.length > 0, `preset ${id} would render the no-description placeholder`);
    assert.equal(preset.description, preset.description.trim());
    // The settings card clamps the description to four lines; keep it short.
    assert.ok(preset.description.length <= 120, `preset ${id} description is too long`);
  });
}

test("the retired super-agent preset is gone", () => {
  assert.equal(presets["super-agent"], undefined);
  assert.equal(patch.includes("super-agent"), false);
});

test("team-management tools are mounted only inside the team-agent preset", () => {
  const start = patch.indexOf("id: preset-team-agent");
  assert.ok(start > 0);
  const block = patch.slice(start);
  assert.match(block, /- id: team-management-tools\n\s+name: dsh-chat\/team-tools/);
  assert.equal((patch.match(/name: dsh-chat\/team-tools/g) ?? []).length, 1);
});
