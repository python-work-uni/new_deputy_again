import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cleanupDir,
  columns,
  createSeededDatabase,
  normalizeRow,
  openDb,
  repoRoot,
  requireTable,
  runNpmScript,
  snapshotDatabase,
  tableExists,
  tableRows,
} from "./helpers.mjs";

// AC-29 / AC-30 / AC-31 / AC-33 schema groundwork (P5-T1): additive migration
// 005_phase5_team adds news posts, company channels, 1:1 DM conversations,
// messages and per-user read markers with deterministic seeded rows, while
// keeping the verified Phase 1-4 schema/seed/tests intact.

const SEED_TS = "2026-12-24T00:00:00.000Z";

const SEEDED_NEWS = {
  id: 1,
  title: "Welcome to the Kestrel Pavilion team hub",
  body: "Share updates, announcements and team news here. Say hello in the Team channel.",
  author_id: 1,
  created_at: SEED_TS,
  updated_at: SEED_TS,
};

const SEEDED_CHANNEL = {
  id: 1,
  name: "Team",
  created_by: 1,
  created_at: SEED_TS,
  updated_at: SEED_TS,
};

const SEEDED_CHANNEL_MESSAGES = [
  {
    id: 1,
    channel_id: 1,
    conversation_id: null,
    author_id: 1,
    body: "Welcome to the Team channel — share shift notes and updates here.",
    created_at: "2026-12-24T00:00:01.000Z",
    updated_at: "2026-12-24T00:00:01.000Z",
  },
  {
    id: 2,
    channel_id: 1,
    conversation_id: null,
    author_id: 2,
    body: "Thanks Maya — ready for the weekend roster.",
    created_at: "2026-12-24T00:00:02.000Z",
    updated_at: "2026-12-24T00:00:02.000Z",
  },
];

const SEEDED_DM_CONVERSATION = {
  id: 1,
  type: "direct",
  user_low_id: 1,
  user_high_id: 2,
  created_at: SEED_TS,
  updated_at: SEED_TS,
};

const SEEDED_DM_MESSAGES = [
  {
    id: 3,
    channel_id: null,
    conversation_id: 1,
    author_id: 2,
    body: "Hi Maya, can you confirm my Friday shift?",
    created_at: "2026-12-24T00:00:03.000Z",
    updated_at: "2026-12-24T00:00:03.000Z",
  },
  {
    id: 4,
    channel_id: null,
    conversation_id: 1,
    author_id: 1,
    body: "Confirmed — see you Friday at 9:00 am.",
    created_at: "2026-12-24T00:00:04.000Z",
    updated_at: "2026-12-24T00:00:04.000Z",
  },
];

const REQUIRE_COLUMNS = {
  news_posts: ["id", "title", "body", "author_id", "created_at", "updated_at"],
  channels: ["id", "name", "created_by", "created_at", "updated_at"],
  conversations: [
    "id",
    "type",
    "user_low_id",
    "user_high_id",
    "created_at",
    "updated_at",
  ],
  conversation_participants: ["conversation_id", "user_id"],
  messages: [
    "id",
    "channel_id",
    "conversation_id",
    "author_id",
    "body",
    "created_at",
    "updated_at",
  ],
  read_markers: [
    "id",
    "user_id",
    "channel_id",
    "conversation_id",
    "last_read_message_id",
    "last_read_at",
    "updated_at",
  ],
};

const PHASE5_TABLES = [
  "messages",
  "read_markers",
  "conversation_participants",
  "conversations",
  "channels",
  "news_posts",
];

function indexColumns(db, table) {
  return db
    .prepare(`PRAGMA index_list(${table})`)
    .all()
    .map((index) => {
      const cols = db
        .prepare(`PRAGMA index_info(${index.name})`)
        .all()
        .map((row) => String(row.name));
      return { name: String(index.name), unique: Number(index.unique) === 1, columns: cols };
    });
}

function pick(row, keys) {
  const out = {};
  for (const key of keys) out[key] = row[key];
  return out;
}

function seedSnapshot(db) {
  return {
    news: tableRows(db, "news_posts").map((row) => pick(row, ["id", "title", "body", "author_id", "created_at", "updated_at"])),
    channels: tableRows(db, "channels").map((row) => pick(row, ["id", "name", "created_by", "created_at", "updated_at"])),
    conversations: tableRows(db, "conversations").map((row) => pick(row, ["id", "type", "user_low_id", "user_high_id", "created_at", "updated_at"])),
    participants: tableRows(db, "conversation_participants")
      .map((row) => ({ conversation_id: row.conversation_id, user_id: row.user_id }))
      .sort((a, b) => Number(a.conversation_id) - Number(b.conversation_id) || Number(a.user_id) - Number(b.user_id)),
    messages: tableRows(db, "messages")
      .map((row) => pick(row, ["id", "channel_id", "conversation_id", "author_id", "body", "created_at", "updated_at"]))
      .sort((a, b) => Number(a.id) - Number(b.id)),
    read_markers: tableRows(db, "read_markers").map(normalizeRow),
  };
}

function runGetDb(dbPath) {
  return spawnSync(
    "npx",
    [
      "tsx",
      "-e",
      'import { getDb } from "./src/lib/db.ts"; getDb();',
    ],
    {
      cwd: repoRoot,
      env: { ...process.env, DATABASE_PATH: dbPath },
      encoding: "utf8",
      timeout: 120_000,
    },
  );
}

test("AC-29/AC-30 schema: migration 005_phase5_team adds news/channel/DM/message/read-marker tables, indexes and deterministic seeded rows", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requireTable(db, "migrations");
      const migrationNames = tableRows(db, "migrations").map((row) => String(row.name));
      for (const name of [
        "001_phase1_foundation",
        "002_phase2_rostering",
        "003_phase3_timesheets",
        "004_phase4_payroll",
        "005_phase5_team",
      ]) {
        assert.ok(
          migrationNames.includes(name),
          `migrations must include ${name} (found: ${migrationNames.join(", ")})`,
        );
      }

      for (const [table, required] of Object.entries(REQUIRE_COLUMNS)) {
        requireTable(db, table);
        const actual = columns(db, table);
        for (const col of required) {
          assert.ok(
            actual.includes(col),
            `table ${table} must have column ${col} (found: ${actual.join(", ")})`,
          );
        }
      }

      // Verified Phase 1-4 baseline remains intact.
      assert.equal(tableRows(db, "business").length, 1);
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "areas").length, 6);
      assert.equal(tableRows(db, "users").length, 9);
      assert.equal(tableRows(db, "employee_profiles").length, 9);
      assert.equal(tableRows(db, "payroll_settings").length, 1);
      requireTable(db, "shifts");
      requireTable(db, "timesheet_entries");
      requireTable(db, "pay_runs");

      // Required lookup/ordering/unique indexes.
      const messageIndexes = indexColumns(db, "messages");
      assert.ok(
        messageIndexes.some(
          (idx) =>
            idx.columns.length === 2 &&
            idx.columns[0] === "channel_id" &&
            idx.columns[1] === "created_at",
        ),
        `messages must have an index on (channel_id, created_at) (found: ${JSON.stringify(messageIndexes)})`,
      );
      assert.ok(
        messageIndexes.some(
          (idx) =>
            idx.columns.length === 2 &&
            idx.columns[0] === "conversation_id" &&
            idx.columns[1] === "created_at",
        ),
        `messages must have an index on (conversation_id, created_at) (found: ${JSON.stringify(messageIndexes)})`,
      );
      const conversationIndexes = indexColumns(db, "conversations");
      assert.ok(
        conversationIndexes.some(
          (idx) =>
            idx.unique &&
            idx.columns.length === 2 &&
            idx.columns[0] === "user_low_id" &&
            idx.columns[1] === "user_high_id",
        ),
        `conversations must have a unique canonical-pair index on (user_low_id, user_high_id) (found: ${JSON.stringify(conversationIndexes)})`,
      );
      const readIndexes = indexColumns(db, "read_markers");
      assert.ok(
        readIndexes.some(
          (idx) =>
            idx.unique &&
            idx.columns.length === 2 &&
            idx.columns[0] === "user_id" &&
            idx.columns[1] === "channel_id",
        ),
        `read_markers must have a unique index on (user_id, channel_id) (found: ${JSON.stringify(readIndexes)})`,
      );
      assert.ok(
        readIndexes.some(
          (idx) =>
            idx.unique &&
            idx.columns.length === 2 &&
            idx.columns[0] === "user_id" &&
            idx.columns[1] === "conversation_id",
        ),
        `read_markers must have a unique index on (user_id, conversation_id) (found: ${JSON.stringify(readIndexes)})`,
      );
      const participantIndexes = indexColumns(db, "conversation_participants");
      assert.ok(
        participantIndexes.some(
          (idx) =>
            idx.unique &&
            idx.columns.length === 2 &&
            idx.columns.includes("conversation_id") &&
            idx.columns.includes("user_id"),
        ),
        `conversation_participants must have a unique (conversation_id, user_id) index (found: ${JSON.stringify(participantIndexes)})`,
      );

      // Deterministic seeded welcome news post.
      const news = tableRows(db, "news_posts");
      assert.equal(news.length, 1, "seed must create exactly one welcome news post");
      assert.deepEqual(
        pick(news[0], ["id", "title", "body", "author_id", "created_at", "updated_at"]),
        SEEDED_NEWS,
      );

      // Deterministic seeded Team channel + messages.
      const channels = tableRows(db, "channels");
      assert.equal(channels.length, 1, "seed must create exactly one company channel");
      assert.deepEqual(
        pick(channels[0], ["id", "name", "created_by", "created_at", "updated_at"]),
        SEEDED_CHANNEL,
      );
      const messages = tableRows(db, "messages").sort((a, b) => Number(a.id) - Number(b.id));
      assert.equal(messages.length, 4, "seed must create 2 channel messages + 2 DM messages");
      const channelMessages = messages.filter((row) => row.channel_id !== null);
      const dmMessages = messages.filter((row) => row.conversation_id !== null);
      assert.deepEqual(
        channelMessages.map((row) =>
          pick(row, ["id", "channel_id", "conversation_id", "author_id", "body", "created_at", "updated_at"]),
        ),
        SEEDED_CHANNEL_MESSAGES,
      );
      assert.deepEqual(
        dmMessages.map((row) =>
          pick(row, ["id", "channel_id", "conversation_id", "author_id", "body", "created_at", "updated_at"]),
        ),
        SEEDED_DM_MESSAGES,
      );

      // Deterministic seeded 1:1 DM between Maya (1) and Owen (2).
      const conversations = tableRows(db, "conversations");
      assert.equal(conversations.length, 1, "seed must create exactly one 1:1 DM conversation");
      assert.deepEqual(
        pick(conversations[0], ["id", "type", "user_low_id", "user_high_id", "created_at", "updated_at"]),
        SEEDED_DM_CONVERSATION,
      );
      const participants = tableRows(db, "conversation_participants")
        .map((row) => [Number(row.conversation_id), Number(row.user_id)])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      assert.deepEqual(participants, [
        [1, 1],
        [1, 2],
      ]);

      // No seeded read markers: unread counts are deterministic from messages.
      assert.equal(tableRows(db, "read_markers").length, 0);
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-29/AC-30/AC-33 schema: 005 tables enforce non-empty text, single-scope CHECKs, canonical DM uniqueness, read-marker uniqueness and cascades", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    db.exec("PRAGMA foreign_keys = ON;");
    try {
      // Channel name non-empty and unique case-insensitively.
      assert.throws(
        () =>
          db
            .prepare("INSERT INTO channels (name, created_by, created_at, updated_at) VALUES (?, 1, ?, ?)")
            .run("team", SEED_TS, SEED_TS),
        /UNIQUE|constraint/i,
        "channel names must be unique case-insensitively (Team vs team)",
      );
      for (const badName of ["", "   "]) {
        assert.throws(
          () =>
            db
              .prepare("INSERT INTO channels (name, created_by, created_at, updated_at) VALUES (?, 1, ?, ?)")
              .run(badName, SEED_TS, SEED_TS),
          /CHECK|constraint/i,
          "channels.name must reject empty/whitespace strings",
        );
      }

      // News title/body non-empty and author FK.
      for (const [title, body] of [
        ["", "Body"],
        ["   ", "Body"],
        ["Title", ""],
        ["Title", "   "],
      ]) {
        assert.throws(
          () =>
            db
              .prepare(
                "INSERT INTO news_posts (title, body, author_id, created_at, updated_at) VALUES (?, ?, 1, ?, ?)",
              )
              .run(title, body, SEED_TS, SEED_TS),
          /CHECK|constraint/i,
          "news_posts must reject empty/whitespace title or body",
        );
      }
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO news_posts (title, body, author_id, created_at, updated_at) VALUES ('FK', 'Body', 999999, ?, ?)",
            )
            .run(SEED_TS, SEED_TS),
        /FOREIGN KEY|constraint/i,
        "news_posts.author_id must reference an existing user",
      );

      // Messages must have exactly one non-null scope and non-empty body.
      const messageInsert = db.prepare(
        "INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at) VALUES (?, ?, 1, ?, ?, ?)",
      );
      assert.throws(
        () => messageInsert.run(null, null, "No scope", SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "messages must reject rows with neither channel_id nor conversation_id",
      );
      assert.throws(
        () => messageInsert.run(1, 1, "Both scopes", SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "messages must reject rows with both channel_id and conversation_id",
      );
      assert.throws(
        () => messageInsert.run(1, null, "   ", SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "messages.body must reject whitespace-only text",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at) VALUES (1, NULL, 999999, 'Bad author', ?, ?)",
            )
            .run(SEED_TS, SEED_TS),
        /FOREIGN KEY|constraint/i,
        "messages.author_id must reference an existing user",
      );

      // Conversations: only direct type, low < high, unique canonical pair.
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at) VALUES ('group', 3, 4, ?, ?)",
            )
            .run(SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "conversations.type must only allow direct",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at) VALUES ('direct', 5, 3, ?, ?)",
            )
            .run(SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "conversations must enforce user_low_id < user_high_id",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at) VALUES ('direct', 2, 1, ?, ?)",
            )
            .run(SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "conversations must enforce canonical low/high ordering",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at) VALUES ('direct', 1, 2, ?, ?)",
            )
            .run(SEED_TS, SEED_TS),
        /UNIQUE|constraint/i,
        "conversations must enforce unique canonical DM pair",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO conversation_participants (conversation_id, user_id) VALUES (1, 2)",
            )
            .run(),
        /UNIQUE|constraint/i,
        "conversation_participants must enforce unique (conversation_id, user_id)",
      );

      // Read markers: single scope + unique per user+scope.
      const markerInsert = db.prepare(
        "INSERT INTO read_markers (user_id, channel_id, conversation_id, last_read_message_id, last_read_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      );
      assert.throws(
        () => markerInsert.run(1, null, null, 1, SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "read_markers must reject markers with no scope",
      );
      assert.throws(
        () => markerInsert.run(1, 1, 1, 1, SEED_TS, SEED_TS),
        /CHECK|constraint/i,
        "read_markers must reject markers with both scopes",
      );
      markerInsert.run(1, 1, null, 2, SEED_TS, SEED_TS);
      assert.throws(
        () => markerInsert.run(1, 1, null, 2, SEED_TS, SEED_TS),
        /UNIQUE|constraint/i,
        "read_markers must be unique per user+channel",
      );
      markerInsert.run(1, null, 1, 4, SEED_TS, SEED_TS);
      assert.throws(
        () => markerInsert.run(1, null, 1, 4, SEED_TS, SEED_TS),
        /UNIQUE|constraint/i,
        "read_markers must be unique per user+conversation",
      );

      // Cascades for temporary channel/conversation rows.
      const channelId = Number(
        db
          .prepare("INSERT INTO channels (name, created_by, created_at, updated_at) VALUES ('Temp Cascade', 1, ?, ?)")
          .run(SEED_TS, SEED_TS).lastInsertRowid,
      );
      const tempMessageId = Number(
        db
          .prepare(
            "INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at) VALUES (?, NULL, 1, 'cascade me', ?, ?)",
          )
          .run(channelId, SEED_TS, SEED_TS).lastInsertRowid,
      );
      db.prepare("DELETE FROM channels WHERE id = ?").run(channelId);
      assert.equal(
        Number(
          db.prepare("SELECT COUNT(*) AS count FROM messages WHERE id = ?").get(tempMessageId).count,
        ),
        0,
        "deleting a channel must cascade its messages",
      );

      const conversationId = Number(
        db
          .prepare(
            "INSERT INTO conversations (type, user_low_id, user_high_id, created_at, updated_at) VALUES ('direct', 3, 4, ?, ?)",
          )
          .run(SEED_TS, SEED_TS).lastInsertRowid,
      );
      db.prepare("INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, 3), (?, 4)").run(
        conversationId,
        conversationId,
      );
      const dmMessageId = Number(
        db
          .prepare(
            "INSERT INTO messages (channel_id, conversation_id, author_id, body, created_at, updated_at) VALUES (NULL, ?, 3, 'dm cascade', ?, ?)",
          )
          .run(conversationId, SEED_TS, SEED_TS).lastInsertRowid,
      );
      db.prepare("DELETE FROM conversations WHERE id = ?").run(conversationId);
      assert.equal(
        Number(db.prepare("SELECT COUNT(*) AS count FROM conversation_participants WHERE conversation_id = ?").get(conversationId).count),
        0,
        "deleting a conversation must cascade its participants",
      );
      assert.equal(
        Number(db.prepare("SELECT COUNT(*) AS count FROM messages WHERE id = ?").get(dmMessageId).count),
        0,
        "deleting a conversation must cascade its messages",
      );
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-29/AC-30 schema: migration 005 upgrades a Phase 4 database additively, seeds deterministically and is idempotent on reopen/reset", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    // Fresh reset must already include 005 + deterministic Phase 5 seed.
    let db = openDb(dbPath);
    let seededPhase5;
    try {
      const names = tableRows(db, "migrations").map((row) => String(row.name));
      assert.ok(
        names.includes("005_phase5_team"),
        `fresh db must apply 005_phase5_team (found: ${names.join(", ")})`,
      );
      for (const table of PHASE5_TABLES) requireTable(db, table);
      assert.equal(tableRows(db, "users").length, 9);
      seededPhase5 = seedSnapshot(db);
      assert.deepEqual(seededPhase5.news, [
        pick(SEEDED_NEWS, ["id", "title", "body", "author_id", "created_at", "updated_at"]),
      ]);
      assert.equal(seededPhase5.messages.length, 4);
    } finally {
      db.close();
    }

    // Simulate a verified Phase 4 database: remove migration 005 and its tables,
    // leaving all Phase 1-4 rows (business, users, staff, payroll) intact.
    db = openDb(dbPath);
    try {
      db.exec("PRAGMA foreign_keys = OFF;");
      for (const table of PHASE5_TABLES) db.exec(`DROP TABLE IF EXISTS ${table};`);
      db.prepare("DELETE FROM migrations WHERE name = '005_phase5_team'").run();
      for (const table of PHASE5_TABLES) {
        assert.equal(tableExists(db, table), false, `${table} should be absent in simulated Phase 4 DB`);
      }
      assert.equal(tableRows(db, "users").length, 9);
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "payroll_settings").length, 1);
    } finally {
      db.close();
    }

    // Opening the app DB (getDb → migrate + seed) upgrades additively and re-seeds.
    const upgrade = runGetDb(dbPath);
    assert.equal(
      upgrade.status,
      0,
      `opening a Phase 4 DB after 005 must succeed:\nstdout:\n${upgrade.stdout}\nstderr:\n${upgrade.stderr}`,
    );
    db = openDb(dbPath);
    try {
      const names = tableRows(db, "migrations").map((row) => String(row.name));
      assert.ok(names.includes("005_phase5_team"), "upgrade must record 005_phase5_team");
      for (const table of PHASE5_TABLES) requireTable(db, table);
      assert.equal(tableRows(db, "users").length, 9, "upgrade must not duplicate or remove seeded users");
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "areas").length, 6);
      assert.deepEqual(seedSnapshot(db), seededPhase5, "upgrade seed must match fresh reset deterministically");
    } finally {
      db.close();
    }

    // Re-opening again is idempotent (no duplicate seeded rows).
    const reopen = runGetDb(dbPath);
    assert.equal(
      reopen.status,
      0,
      `re-opening an upgraded DB must succeed:\nstdout:\n${reopen.stdout}\nstderr:\n${reopen.stderr}`,
    );
    db = openDb(dbPath);
    try {
      assert.deepEqual(seedSnapshot(db), seededPhase5, "re-opening must not duplicate Phase 5 seed rows");
    } finally {
      db.close();
    }

    // Reset is repeatable and deterministic.
    const reset1 = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(reset1.status, 0, `db:reset failed:\n${reset1.stdout}\n${reset1.stderr}`);
    db = openDb(dbPath);
    let afterReset1;
    try {
      afterReset1 = seedSnapshot(db);
    } finally {
      db.close();
    }
    const reset2 = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(reset2.status, 0, `second db:reset failed:\n${reset2.stdout}\n${reset2.stderr}`);
    db = openDb(dbPath);
    try {
      assert.deepEqual(seedSnapshot(db), afterReset1, "repeated db:reset must produce deterministic Phase 5 seed rows");
      assert.deepEqual(afterReset1, seededPhase5, "db:reset seed must match fresh baseline");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-29/AC-30 schema: existing Phase 1-4 tables and seed counts remain untouched by 005", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      const tables = snapshotDatabase(dbPath, [
        "business",
        "locations",
        "areas",
        "users",
        "employee_profiles",
        "payroll_settings",
        "public_holidays",
        "tax_brackets",
      ]);
      assert.equal(tables.business.length, 1);
      assert.equal(tables.locations.length, 1);
      assert.equal(tables.locations[0].name, "Digipark Sydney");
      assert.equal(tables.areas.length, 6);
      assert.equal(tables.users.length, 9);
      assert.equal(tables.employee_profiles.length, 9);
      assert.equal(tables.payroll_settings.length, 1);
      assert.equal(tables.public_holidays.length, 11);
      assert.equal(tables.tax_brackets.length, 5);
      assert.ok(
        !JSON.stringify(tables).includes("scrypt$") &&
          !JSON.stringify(tables).includes("demo1234"),
        "normalized Phase 1-4 snapshot must not expose password hashes or demo plaintext",
      );
      requireTable(db, "sessions");
      requireTable(db, "shifts");
      requireTable(db, "availability_weekly");
      requireTable(db, "leave_requests");
      requireTable(db, "notifications");
      requireTable(db, "clock_sessions");
      requireTable(db, "clock_breaks");
      requireTable(db, "timesheet_entries");
      requireTable(db, "pay_runs");
      requireTable(db, "payslips");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
