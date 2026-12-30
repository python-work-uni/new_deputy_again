import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { repoPath } from "./helpers.mjs";
import { assertRepoFile, readRepoText } from "./phase7-helpers.mjs";

// AC-67: unassigned draft shifts are lighter/dashed empty-slot cards on
// desktop shift-block, manager mobile mobile-shift and deputy-week-block with
// data-empty-slot="true", a visible Empty slot badge and retained Open/Open
// Shift/OPEN text/attributes; manager schedule records include
// hasLinkedTimesheets (verified in ac-66); draft cards expose quick Delete
// only when draft and hasLinkedTimesheets === false; every manager card has
// direct Copy; desktop actions stay compact on one non-wrapping row with
// aria-label/title tooltips, card body/Edit opens Edit dialog, action buttons
// stop propagation and preserve drag/drop/Assign/cost/hours; mobile day/week
// actions are >=40px touch targets wrapping within the card with no overflow.

function componentSources() {
  const dir = repoPath("src/components");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => readRepoText(`src/components/${name}`))
    .join("\n");
}

function findRule(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`${escaped}[^{}]*\\{([^{}]*)\\}`, "s").exec(css);
  return match ? match[1] : "";
}

function mediaBlocks(css, query) {
  const blocks = [];
  let index = 0;
  while (index < css.length) {
    const found = css.indexOf(query, index);
    if (found < 0) break;
    const open = css.indexOf("{", found);
    if (open < 0) break;
    let depth = 0;
    let end = open;
    for (; end < css.length; end += 1) {
      if (css[end] === "{") depth += 1;
      if (css[end] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    blocks.push(css.slice(open + 1, end));
    index = end + 1;
  }
  return blocks;
}

function assertMinTarget(rule, label) {
  const minWidth = /min-width\s*:\s*(\d+)px/.exec(rule);
  const minHeight = /min-height\s*:\s*(\d+)px/.exec(rule);
  assert.ok(minWidth, `${label} must declare min-width in px`);
  assert.ok(Number(minWidth[1]) >= 40, `${label} min-width must be >= 40px (got ${minWidth[1]}px)`);
  assert.ok(minHeight, `${label} must declare min-height in px`);
  assert.ok(Number(minHeight[1]) >= 40, `${label} min-height must be >= 40px (got ${minHeight[1]}px)`);
}

test("AC-67 ScheduleClient source: empty-slot attributes/classes/badge, quick Delete eligibility guard, direct Copy clone, tooltips/aria-labels, card body Edit/stopPropagation, drag/drop/Assign preserved and mobile day/week actions", () => {
  assertRepoFile("src/components/ScheduleClient.tsx", "Phase 15 UI lives in ScheduleClient.tsx");
  const source = componentSources();

  for (const token of [
    "data-empty-slot",
    "empty-slot-badge",
    "Empty slot",
    "hl-sched-block-empty",
    "hl-mobile-shift-empty",
    "hl-week-block-empty",
    "hl-shift-action",
    "shift-block",
    "mobile-shift",
    "deputy-week-block",
    "data-status",
    "data-open",
    "data-shift-id",
    "data-date",
    "hasLinkedTimesheets",
    "copy-shift",
    "delete-shift",
    "assign-shift",
    "schedule-action-alert",
    "schedule-action-status",
    "edit",
    "Edit",
    "Assign",
    "Open Shift",
    "OPEN",
  ]) {
    assert.ok(source.includes(token), `ScheduleClient/cards must include ${token}`);
  }
  assert.match(
    source,
    /employeeId\s*===\s*null/,
    "empty-slot predicate must check unassigned employeeId === null",
  );
  assert.match(
    source,
    /status\s*===\s*["']draft["']/,
    "empty-slot/delete predicates must check status === 'draft'",
  );
  assert.match(
    source,
    /data-empty-slot/,
    "shift cards must bind data-empty-slot",
  );
  assert.match(
    source,
    /aria-label\s*=\s*["']Copy["']|aria-label=\{?["']Copy["']\}?/,
    "Copy button must expose aria-label Copy",
  );
  assert.match(
    source,
    /title\s*=\s*["']Copy["']|title=\{?["']Copy["']\}?/,
    "Copy button must expose a title tooltip Copy",
  );
  assert.match(
    source,
    /aria-label\s*=\s*["']Delete["']|aria-label=\{?["']Delete["']\}?/,
    "Delete button must expose aria-label Delete",
  );
  assert.match(
    source,
    /title\s*=\s*["']Delete["']|title=\{?["']Delete["']\}?/,
    "Delete button must expose a title tooltip Delete",
  );
  assert.match(
    source,
    /hasLinkedTimesheets/,
    "Delete eligibility must consult shift.hasLinkedTimesheets",
  );
  assert.match(
    source,
    /!shift\.hasLinkedTimesheets|shift\.hasLinkedTimesheets\s*===\s*false|hasLinkedTimesheets\s*===\s*false/,
    "quick Delete must require hasLinkedTimesheets === false",
  );
  assert.match(
    source,
    /\/clone/,
    "Copy must call the clone API route",
  );
  assert.match(
    source,
    /body:\s*["']\{\}["']|body:\s*JSON\.stringify\(\s*\{\s*\}\s*\)/,
    "Copy clone request body must be exactly {}",
  );
  assert.match(source, /stopPropagation\s*\(/, "card action buttons must stop propagation so they do not open Edit");
  assert.ok((source.match(/stopPropagation\s*\(/g) ?? []).length >= 2, "Copy/Assign/Delete actions must stop propagation");
  assert.match(source, /draggable\s*=\s*["']true["']|draggable="true"/, "employee drag-and-drop must be preserved");
  assert.match(source, /onDragStart/, "employee drag start must be preserved");
  assert.match(source, /onDrop/, "drag/drop assignment must be preserved");
  assert.match(source, /mode:\s*["']edit["']/, "card body/Edit must open the edit dialog");
  assert.match(source, /role="status"/, "success summaries must use role=status");
  assert.match(source, /role="alert"/, "errors must use role=alert");
});

test("AC-67 CSS: empty-slot dashed/distinct lighter styles, desktop compact no-wrap action row and mobile >=40px action touch targets", () => {
  assertRepoFile("src/app/globals.css", "Phase 15 CSS lives in src/app/globals.css");
  const css = readRepoText("src/app/globals.css");

  for (const selector of [".hl-sched-block-empty", ".hl-mobile-shift-empty", ".hl-week-block-empty"]) {
    const rule = findRule(css, selector);
    assert.ok(rule.length > 0, `globals.css must define a ${selector} rule`);
    assert.match(rule, /border(?:-style)?\s*:[^;]*dashed/i, `${selector} must use a dashed border`);
    const background = /background(?:-color)?\s*:\s*([^;]+);/i.exec(rule);
    assert.ok(background, `${selector} must declare a background`);
    const value = background[1].trim().toLowerCase();
    for (const other of ["#f3f2fb", "#d2f8d9", "#f9eef5"]) {
      assert.notEqual(value, other, `${selector} background must differ from existing shift style ${other}`);
    }
  }

  const actionsRule = findRule(css, ".hl-sched-block-actions");
  assert.ok(actionsRule.length > 0, "globals.css must define .hl-sched-block-actions");
  assert.match(actionsRule, /flex-wrap\s*:\s*nowrap/i, "desktop .hl-sched-block-actions must not wrap (flex-wrap: nowrap)");

  const compactRule = findRule(css, ".hl-sched-block-actions .hl-shift-action") || findRule(css, ".hl-sched-block-actions .hl-btn");
  assert.ok(compactRule.length > 0, "globals.css must define compact desktop action button styles under .hl-sched-block-actions");
  const fontSize = /font-size\s*:\s*(\d+)px/.exec(compactRule);
  if (fontSize) {
    assert.ok(Number(fontSize[1]) <= 12, "desktop action buttons must stay compact (font-size <= 12px)");
  }

  const mobileBlocks = mediaBlocks(css, "@media (max-width: 767px)");
  const mobileActionRule = mobileBlocks
    .map((block) => findRule(block, ".hl-shift-action"))
    .find((rule) => rule.length > 0);
  assert.ok(mobileActionRule, "globals.css must define .hl-shift-action inside @media (max-width: 767px)");
  assertMinTarget(mobileActionRule, "mobile .hl-shift-action");
});
