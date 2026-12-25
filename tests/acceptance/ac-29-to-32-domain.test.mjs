import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { repoPath, repoRoot } from "./helpers.mjs";

// AC-29 / AC-30 / AC-31 / AC-32 domain groundwork (P5-T1/P5-T3/P5-T4):
// pure team helpers in src/lib/team.ts, pure dashboard aggregation helpers in
// src/lib/dashboard.ts, pure offline cache naming/endpoint helpers in
// src/lib/offline.ts, and service-worker cache version/cacheable endpoints.

const TEAM_MODULE = "src/lib/team.ts";
const DASHBOARD_MODULE = "src/lib/dashboard.ts";
const OFFLINE_MODULE = "src/lib/offline.ts";

function runTsxCheck(code) {
  return spawnSync("npx", ["tsx", "-e", code], {
    cwd: repoRoot,
    encoding: "utf8",
    timeout: 120_000,
  });
}

function assertTsxOk(result, label) {
  assert.equal(
    result.status,
    0,
    `${label} failed:\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
}

test("AC-29/AC-30 domain: src/lib/team.ts exports pure validation, ordering, canonical DM pair, unread and filter helpers with pinned semantics", () => {
  assert.ok(
    existsSync(repoPath(TEAM_MODULE)),
    `Phase 5 team domain module ${TEAM_MODULE} must exist`,
  );
  const script = `
    import assert from "node:assert/strict";
    import * as team from "./src/lib/team.ts";
    const required = [
      "NEWS_TITLE_MAX_LENGTH",
      "NEWS_BODY_MAX_LENGTH",
      "CHANNEL_NAME_MAX_LENGTH",
      "MESSAGE_BODY_MAX_LENGTH",
      "CONVERSATION_FILTERS",
      "canonicalDmPair",
      "countUnreadMessages",
      "filterConversations",
      "sortConversations",
      "sortNewsPosts",
      "sortMessages",
      "normalizeNewsPostInput",
      "normalizeChannelName",
      "normalizeMessageBody",
    ];
    for (const name of required) {
      if (team[name] === undefined) {
        console.error("MISSING_EXPORT:" + name);
        process.exit(2);
      }
    }
    assert.equal(team.NEWS_TITLE_MAX_LENGTH, 120);
    assert.equal(team.NEWS_BODY_MAX_LENGTH, 5000);
    assert.equal(team.CHANNEL_NAME_MAX_LENGTH, 80);
    assert.equal(team.MESSAGE_BODY_MAX_LENGTH, 2000);
    assert.deepEqual(team.CONVERSATION_FILTERS, ["all", "unread", "direct", "channels"]);

    // Canonical DM pair ordering and validation.
    assert.deepEqual(team.canonicalDmPair(8, 2), { lowUserId: 2, highUserId: 8 });
    assert.deepEqual(team.canonicalDmPair(2, 8), { lowUserId: 2, highUserId: 8 });
    assert.deepEqual(team.canonicalDmPair(5, 5 + 1), { lowUserId: 5, highUserId: 6 });
    for (const [a, b] of [
      [4, 4],
      [0, 2],
      [2, 0],
      [-1, 2],
      [2.5, 3],
      ["2", 3],
      [Number.NaN, 3],
    ]) {
      assert.throws(() => team.canonicalDmPair(a, b), /Error|positive|same|integer|invalid/i);
    }

    // Unread count: messages from others with id > lastReadMessageId; own messages excluded.
    const messages = [
      { id: 1, authorId: 2 },
      { id: 2, authorId: 1 },
      { id: 3, authorId: 3 },
      { id: 4, authorId: 1 },
      { id: 5, authorId: 2 },
    ];
    assert.equal(team.countUnreadMessages(messages, { userId: 1, lastReadMessageId: null }), 3);
    assert.equal(team.countUnreadMessages(messages, { userId: 1 }), 3);
    assert.equal(team.countUnreadMessages(messages, { userId: 1, lastReadMessageId: 0 }), 3);
    assert.equal(team.countUnreadMessages(messages, { userId: 1, lastReadMessageId: 2 }), 2);
    assert.equal(team.countUnreadMessages(messages, { userId: 1, lastReadMessageId: 4 }), 1);
    assert.equal(team.countUnreadMessages(messages, { userId: 1, lastReadMessageId: 5 }), 0);
    assert.equal(team.countUnreadMessages([], { userId: 1, lastReadMessageId: null }), 0);
    assert.equal(team.countUnreadMessages(messages, { userId: 2, lastReadMessageId: 1 }), 3);

    // Conversation filters: all / unread / direct / channels, returning new arrays.
    const conversations = [
      { id: 1, kind: "channel", name: "Team", unreadCount: 2, lastMessageAt: "2026-12-25T02:00:00.000Z" },
      { id: 2, kind: "direct", name: "Owen", unreadCount: 0, lastMessageAt: "2026-12-25T03:00:00.000Z" },
      { id: 3, kind: "direct", name: "Tessa", unreadCount: 1, lastMessageAt: "2026-12-25T01:00:00.000Z" },
    ];
    const originalJson = JSON.stringify(conversations);
    assert.deepEqual(team.filterConversations(conversations, "all").map((c) => c.id), [1, 2, 3]);
    assert.deepEqual(team.filterConversations(conversations, "unread").map((c) => c.id), [1, 3]);
    assert.deepEqual(team.filterConversations(conversations, "direct").map((c) => c.id), [2, 3]);
    assert.deepEqual(team.filterConversations(conversations, "channels").map((c) => c.id), [1]);
    assert.deepEqual(team.filterConversations([], "unread"), []);
    const filtered = team.filterConversations(conversations, "direct");
    assert.notEqual(filtered, conversations);
    assert.equal(JSON.stringify(conversations), originalJson, "filterConversations must not mutate input");
    assert.throws(() => team.filterConversations(conversations, "bogus"), /filter|invalid|unknown/i);

    // Sorting: conversations newest activity first (tie-break id desc); news newest-first (id desc); messages oldest-first (id asc).
    const unorderedConversations = [
      { id: 4, lastMessageAt: "2026-12-25T01:00:00.000Z" },
      { id: 9, lastMessageAt: "2026-12-25T03:00:00.000Z" },
      { id: 10, lastMessageAt: "2026-12-25T03:00:00.000Z" },
      { id: 2, lastMessageAt: "2026-12-25T02:00:00.000Z" },
    ];
    const convCopy = JSON.stringify(unorderedConversations);
    assert.deepEqual(team.sortConversations(unorderedConversations).map((c) => c.id), [10, 9, 2, 4]);
    assert.equal(JSON.stringify(unorderedConversations), convCopy, "sortConversations must not mutate input");

    const unorderedNews = [
      { id: 2, createdAt: "2026-12-24T00:00:00.000Z" },
      { id: 5, createdAt: "2026-12-25T01:00:00.000Z" },
      { id: 6, createdAt: "2026-12-25T01:00:00.000Z" },
      { id: 1, createdAt: "2026-12-23T00:00:00.000Z" },
    ];
    assert.deepEqual(team.sortNewsPosts(unorderedNews).map((p) => p.id), [6, 5, 2, 1]);

    const unorderedMessages = [
      { id: 8, createdAt: "2026-12-24T00:00:02.000Z" },
      { id: 3, createdAt: "2026-12-24T00:00:01.000Z" },
      { id: 9, createdAt: "2026-12-24T00:00:02.000Z" },
      { id: 1, createdAt: "2026-12-24T00:00:00.000Z" },
    ];
    assert.deepEqual(team.sortMessages(unorderedMessages).map((m) => m.id), [1, 3, 8, 9]);

    // Validation/normalization helpers trim, enforce non-empty and max lengths.
    assert.deepEqual(team.normalizeNewsPostInput({ title: "  Hello  ", body: "  Team update  " }), {
      title: "Hello",
      body: "Team update",
    });
    const maxTitle = "a".repeat(team.NEWS_TITLE_MAX_LENGTH);
    const maxBody = "b".repeat(team.NEWS_BODY_MAX_LENGTH);
    assert.deepEqual(team.normalizeNewsPostInput({ title: maxTitle, body: maxBody }), {
      title: maxTitle,
      body: maxBody,
    });
    for (const input of [
      { title: "", body: "Body" },
      { title: "   ", body: "Body" },
      { title: "Title", body: "" },
      { title: "Title", body: "  " },
      { title: "a".repeat(team.NEWS_TITLE_MAX_LENGTH + 1), body: "Body" },
      { title: "Title", body: "b".repeat(team.NEWS_BODY_MAX_LENGTH + 1) },
      { title: 5, body: "Body" },
      { title: "Title", body: null },
    ]) {
      assert.throws(() => team.normalizeNewsPostInput(input), /title|body|required|long|string/i);
    }

    assert.equal(team.normalizeChannelName("  Kitchen Crew  "), "Kitchen Crew");
    assert.equal(team.normalizeChannelName("c".repeat(team.CHANNEL_NAME_MAX_LENGTH)).length, team.CHANNEL_NAME_MAX_LENGTH);
    for (const bad of ["", "   ", 5, null, "c".repeat(team.CHANNEL_NAME_MAX_LENGTH + 1)]) {
      assert.throws(() => team.normalizeChannelName(bad), /name|required|long|string/i);
    }

    assert.equal(team.normalizeMessageBody("  Hello team  "), "Hello team");
    assert.equal(team.normalizeMessageBody("m".repeat(team.MESSAGE_BODY_MAX_LENGTH)).length, team.MESSAGE_BODY_MAX_LENGTH);
    for (const bad of ["", "   ", 5, null, "m".repeat(team.MESSAGE_BODY_MAX_LENGTH + 1)]) {
      assert.throws(() => team.normalizeMessageBody(bad), /message|body|required|long|string/i);
    }
    console.log("TEAM_HELPERS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "src/lib/team.ts helpers");
  assert.match(result.stdout, /TEAM_HELPERS_OK/);
});

test("AC-31 domain: src/lib/dashboard.ts exports local-day/week bounds, manager shift metrics (counts, payable minutes, integer-cent labour cost with half-up rounding) and employee weekly summary", () => {
  assert.ok(
    existsSync(repoPath(DASHBOARD_MODULE)),
    `Phase 5 dashboard domain module ${DASHBOARD_MODULE} must exist`,
  );
  const script = `
    import assert from "node:assert/strict";
    import * as dashboard from "./src/lib/dashboard.ts";
    const required = [
      "getDashboardDateBounds",
      "calculateManagerShiftMetrics",
      "calculateEmployeeWeekSummary",
    ];
    for (const name of required) {
      if (dashboard[name] === undefined) {
        console.error("MISSING_EXPORT:" + name);
        process.exit(2);
      }
    }

    // Local date/week bounds (Mon-Sun default, configurable week start).
    assert.deepEqual(dashboard.getDashboardDateBounds("2026-12-25"), {
      today: "2026-12-25",
      weekStart: "2026-12-21",
      weekEnd: "2026-12-27",
    });
    assert.deepEqual(dashboard.getDashboardDateBounds("2026-12-21"), {
      today: "2026-12-21",
      weekStart: "2026-12-21",
      weekEnd: "2026-12-27",
    });
    assert.deepEqual(dashboard.getDashboardDateBounds("2027-01-01"), {
      today: "2027-01-01",
      weekStart: "2026-12-28",
      weekEnd: "2027-01-03",
    });
    assert.deepEqual(dashboard.getDashboardDateBounds("2026-12-25", "sunday"), {
      today: "2026-12-25",
      weekStart: "2026-12-20",
      weekEnd: "2026-12-26",
    });

    const shift = (over = {}) => ({
      id: 1,
      employeeId: 2,
      status: "published",
      workDate: "2026-12-25",
      startTime: "00:00",
      endTime: "23:59",
      breakMinutes: 30,
      hourlyRateCents: 3000,
      ...over,
    });
    const shifts = [
      // Today, published assigned: 1439 - 30 = 1409 payable minutes; 1409 * 3000 / 60 = 70450 cents.
      shift({ id: 1 }),
      // Monday of week: 480 - 30 = 450 minutes; 450 * 3250 / 60 = 24375 cents.
      shift({ id: 2, workDate: "2026-12-21", startTime: "09:00", endTime: "17:00", hourlyRateCents: 3250 }),
      // Rounding half-up: 30 minutes * 3001 / 60 = 1500.5 -> 1501 cents.
      shift({ id: 3, workDate: "2026-12-22", startTime: "09:00", endTime: "09:45", breakMinutes: 15, hourlyRateCents: 3001 }),
      // Draft excluded from today/week counts and cost.
      shift({ id: 4, status: "draft", startTime: "09:00", endTime: "17:00", breakMinutes: 0 }),
      // Published open unassigned today: counts as open shift, not scheduled/cost.
      shift({ id: 5, employeeId: null, startTime: "09:00", endTime: "17:00", breakMinutes: 0, hourlyRateCents: null }),
      // Past open shift excluded from open shifts count.
      shift({ id: 6, employeeId: null, workDate: "2026-12-20", startTime: "09:00", endTime: "17:00", breakMinutes: 0, hourlyRateCents: null }),
      // Published assigned outside current week excluded.
      shift({ id: 7, workDate: "2026-12-28", startTime: "09:00", endTime: "17:00", breakMinutes: 0 }),
    ];
    const inputCopy = JSON.stringify(shifts);
    const metrics = dashboard.calculateManagerShiftMetrics({
      shifts,
      today: "2026-12-25",
      nowTime: "12:00",
      weekStart: "2026-12-21",
    });
    assert.equal(JSON.stringify(shifts), inputCopy, "calculateManagerShiftMetrics must not mutate input");
    assert.equal(metrics.onShiftToday, 1);
    assert.equal(metrics.scheduledToday, 1);
    assert.equal(metrics.openShifts, 1);
    assert.equal(metrics.week.scheduledMinutes, 1889);
    assert.equal(metrics.week.labourCostCents, 96326);
    assert.equal(metrics.week.publishedShiftCount, 3);
    assert.ok(Number.isInteger(metrics.week.labourCostCents));
    assert.ok(Number.isInteger(metrics.week.scheduledMinutes));

    // On-shift window uses local HH:MM with end-exclusive boundaries; overnight start-day handled.
    const dayShift = shift({ id: 20, startTime: "09:00", endTime: "17:00", breakMinutes: 0 });
    for (const [nowTime, expected] of [
      ["08:59", 0],
      ["09:00", 1],
      ["12:00", 1],
      ["16:59", 1],
      ["17:00", 0],
    ]) {
      const m = dashboard.calculateManagerShiftMetrics({
        shifts: [dayShift],
        today: "2026-12-25",
        nowTime,
        weekStart: "2026-12-21",
      });
      assert.equal(m.onShiftToday, expected, "onShiftToday at " + nowTime);
      assert.equal(m.scheduledToday, 1);
    }
    const overnight = shift({ id: 21, startTime: "22:00", endTime: "06:00", breakMinutes: 0 });
    assert.equal(
      dashboard.calculateManagerShiftMetrics({ shifts: [overnight], today: "2026-12-25", nowTime: "23:00", weekStart: "2026-12-21" }).onShiftToday,
      1,
    );
    assert.equal(
      dashboard.calculateManagerShiftMetrics({ shifts: [overnight], today: "2026-12-25", nowTime: "05:00", weekStart: "2026-12-21" }).onShiftToday,
      0,
    );
    // Overnight payable minutes count on the shift's work_date (480m) and week boundary Sunday included.
    const weekEdge = dashboard.calculateManagerShiftMetrics({
      shifts: [
        shift({ id: 30, workDate: "2026-12-27", startTime: "09:00", endTime: "10:00", breakMinutes: 0, hourlyRateCents: 6000 }),
        shift({ id: 31, workDate: "2026-12-20", startTime: "09:00", endTime: "10:00", breakMinutes: 0, hourlyRateCents: 6000 }),
      ],
      today: "2026-12-25",
      nowTime: "12:00",
      weekStart: "2026-12-21",
    });
    assert.equal(weekEdge.week.scheduledMinutes, 60);
    assert.equal(weekEdge.week.labourCostCents, 6000);

    // Missing rate/absent employee is never counted as labour cost; manager profile shifts use supplied rate.
    const noRate = dashboard.calculateManagerShiftMetrics({
      shifts: [shift({ id: 40, hourlyRateCents: null })],
      today: "2026-12-25",
      nowTime: "12:00",
      weekStart: "2026-12-21",
    });
    assert.equal(noRate.week.scheduledMinutes, 1409);
    assert.equal(noRate.week.labourCostCents, 0);

    // Employee weekly scheduled/worked totals with own-only, status and week filtering.
    const weekShifts = [
      shift({ id: 50, employeeId: 2, workDate: "2026-12-21", startTime: "09:00", endTime: "17:00", breakMinutes: 30, hourlyRateCents: 3250 }),
      shift({ id: 51, employeeId: 2, workDate: "2026-12-23", startTime: "22:00", endTime: "06:00", breakMinutes: 0, hourlyRateCents: 3250 }),
      shift({ id: 52, employeeId: 2, workDate: "2026-12-24", startTime: "09:00", endTime: "17:00", breakMinutes: 0, status: "draft" }),
      shift({ id: 53, employeeId: 3, workDate: "2026-12-25", startTime: "09:00", endTime: "17:00", breakMinutes: 0 }),
      shift({ id: 54, employeeId: 2, workDate: "2026-12-28", startTime: "09:00", endTime: "17:00", breakMinutes: 0 }),
    ];
    const entries = [
      { id: 1, employeeId: 2, workDate: "2026-12-21", payableMinutes: 60, status: "pending" },
      { id: 2, employeeId: 2, workDate: "2026-12-22", payableMinutes: 120, status: "approved" },
      { id: 3, employeeId: 2, workDate: "2026-12-23", payableMinutes: 240, status: "rejected" },
      { id: 4, employeeId: 3, workDate: "2026-12-24", payableMinutes: 300, status: "approved" },
      { id: 5, employeeId: 2, workDate: "2026-12-28", payableMinutes: 180, status: "pending" },
    ];
    const summary = dashboard.calculateEmployeeWeekSummary({
      employeeId: 2,
      weekStart: "2026-12-21",
      shifts: weekShifts,
      entries,
    });
    assert.deepEqual(summary, { scheduledMinutes: 930, workedMinutes: 180 });
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "src/lib/dashboard.ts helpers");
});

test("AC-32 domain: src/lib/offline.ts exports pinned cache naming/user-namespace/cacheable-endpoint helpers and public/sw.js is bumped to shell-v2", () => {
  assert.ok(
    existsSync(repoPath(OFFLINE_MODULE)),
    `Phase 5 offline cache helper module ${OFFLINE_MODULE} must exist`,
  );
  const script = `
    import assert from "node:assert/strict";
    import * as offline from "./src/lib/offline.ts";
    const required = [
      "SHELL_CACHE_NAME",
      "USER_CACHE_PREFIX",
      "USER_CACHE_VERSION",
      "CACHEABLE_API_PATHS",
      "ONLINE_ONLY_MESSAGE",
      "userCacheName",
      "isUserCacheName",
      "isCacheableApiRequest",
    ];
    for (const name of required) {
      if (offline[name] === undefined) {
        console.error("MISSING_EXPORT:" + name);
        process.exit(2);
      }
    }
    assert.equal(offline.SHELL_CACHE_NAME, "harbourline-shell-v2");
    assert.equal(offline.USER_CACHE_PREFIX, "harbourline-user-");
    assert.equal(offline.USER_CACHE_VERSION, "v2");
    assert.deepEqual(offline.CACHEABLE_API_PATHS, ["/api/schedule", "/api/calendar", "/api/timesheets"]);
    assert.match(offline.ONLINE_ONLY_MESSAGE, /online|offline/i);
    assert.match(offline.ONLINE_ONLY_MESSAGE, /offline/i);

    assert.equal(offline.userCacheName(5), "harbourline-user-5-v2");
    assert.equal(offline.userCacheName(1), "harbourline-user-1-v2");
    for (const bad of [0, -1, 1.5, "5", null, undefined, Number.NaN]) {
      assert.throws(() => offline.userCacheName(bad), /user|id|positive|integer|invalid/i);
    }
    assert.equal(offline.isUserCacheName("harbourline-user-5-v2"), true);
    assert.equal(offline.isUserCacheName("harbourline-user-1-v2"), true);
    assert.equal(offline.isUserCacheName("harbourline-shell-v2"), false);
    assert.equal(offline.isUserCacheName("harbourline-user-v2"), false);
    assert.equal(offline.isUserCacheName("other-cache"), false);

    // Only GET requests to the three authenticated schedule/timesheet endpoints are cacheable.
    for (const path of ["/api/schedule", "/api/calendar", "/api/timesheets"]) {
      assert.equal(offline.isCacheableApiRequest("GET", path), true, path);
      assert.equal(offline.isCacheableApiRequest("get", path), true, "lowercase method " + path);
      assert.equal(offline.isCacheableApiRequest("POST", path), false, "POST " + path);
      assert.equal(offline.isCacheableApiRequest("PATCH", path), false, "PATCH " + path);
      assert.equal(offline.isCacheableApiRequest("DELETE", path), false, "DELETE " + path);
      assert.equal(offline.isCacheableApiRequest("PUT", path), false, "PUT " + path);
    }
    for (const path of [
      "/api/auth/login",
      "/api/team/conversations",
      "/api/news",
      "/api/dashboard",
      "/api/clock",
      "/api/clock-in",
      "/api/payroll/settings",
      "/api/notifications",
      "/api/staff",
      "/api/schedule/extra",
      "/api/timesheets/bulk-approve",
    ]) {
      assert.equal(offline.isCacheableApiRequest("GET", path), false, "must not cache " + path);
    }
    console.log("OFFLINE_HELPERS_OK");
  `;
  const result = runTsxCheck(script);
  assertTsxOk(result, "src/lib/offline.ts helpers");
  assert.match(result.stdout, /OFFLINE_HELPERS_OK/);

  // Static service-worker contract: shell cache version bumped, per-user prefix
  // and the three cacheable authenticated GET endpoints referenced.
  const sw = readFileSync(repoPath("public/sw.js"), "utf8");
  assert.ok(
    sw.includes("harbourline-shell-v2"),
    "public/sw.js must use the bumped shell cache name harbourline-shell-v2",
  );
  assert.ok(
    !sw.includes('CACHE_NAME = "harbourline-shell-v1"'),
    "public/sw.js must no longer use the Phase 1 harbourline-shell-v1 cache name",
  );
  assert.ok(
    sw.includes("harbourline-user-"),
    "public/sw.js must namespace authenticated data caches with harbourline-user-",
  );
  for (const endpoint of ["/api/schedule", "/api/calendar", "/api/timesheets"]) {
    assert.ok(
      sw.includes(endpoint),
      `public/sw.js must handle cacheable endpoint ${endpoint}`,
    );
  }
});
