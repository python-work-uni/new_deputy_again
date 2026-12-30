import test from "node:test";
import assert from "node:assert/strict";
import { cleanupDir, createSeededDatabase } from "./helpers.mjs";
import { assertRepoFile, readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-60: manager-only pay-category API/store, CRUD, mass assignment, deletion
// semantics and Staff API synchronization. Node acceptance tests pin the route
// surface/RBAC/validation contract and exercise the pinned portable store
// (src/lib/pay-categories-store.ts) + Staff store integration against isolated
// seeded SQLite databases for atomicity and zero-write failure behaviour;
// e2e/37-phase14-pay-categories.spec.ts exercises every HTTP status/JSON shape,
// RBAC and /api/profile omission end-to-end.

const PAY_CATEGORY_KEYS = [
  "assignedEmployeeCount",
  "id",
  "name",
  "normalRateCents",
  "publicHolidayRateCents",
  "sundayRateCents",
];

test("AC-60 routes: manager-only /api/pay-categories collection/item/employees routes, exact field allow-lists, validation, error/status shapes and parameterised store layer", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts store module");
  assertRepoFile("src/app/api/pay-categories/route.ts", "Phase 14 requires GET/POST /api/pay-categories");
  assertRepoFile("src/app/api/pay-categories/[id]/route.ts", "Phase 14 requires PATCH/DELETE /api/pay-categories/[id]");
  assertRepoFile("src/app/api/pay-categories/[id]/employees/route.ts", "Phase 14 requires PUT /api/pay-categories/[id]/employees");

  const collection = readRepoText("src/app/api/pay-categories/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "rejectUnknownKeys",
    "listPayCategories",
    "createPayCategory",
    "expectString",
    "expectInteger",
    "maxLength: 120",
  ]) {
    assert.ok(collection.includes(token), `POST/GET /api/pay-categories must use/export ${token}`);
  }
  assert.match(collection, /export\s+async\s+function\s+GET[\s\S]*?requireApiManager\s*\(/, "GET /api/pay-categories must require a manager");
  assert.match(collection, /export\s+async\s+function\s+POST[\s\S]*?requireApiManager\s*\(/, "POST /api/pay-categories must require a manager");
  assert.match(
    collection,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"name"\s*,\s*"normalRateCents"\s*,\s*"sundayRateCents"\s*,\s*"publicHolidayRateCents"\s*\]\s*\)/,
    "POST /api/pay-categories must accept exactly name, normalRateCents, sundayRateCents, publicHolidayRateCents",
  );
  assert.match(collection, /NextResponse\.json\(\s*\{\s*payCategories\s*[}:]/, "GET /api/pay-categories must return { payCategories }");
  assert.match(collection, /NextResponse\.json\(\s*\{\s*payCategory\s*\}\s*,\s*\{\s*status:\s*201\s*\}\s*\)/, "POST /api/pay-categories must return 201 { payCategory }");
  for (const token of ["409", "400", "trim", "name"]) {
    assert.ok(collection.includes(token), `POST /api/pay-categories route must handle ${token}`);
  }
  assert.doesNotMatch(collection, /execute\s*\(|\.exec\s*\(/, "collection route must not execute raw SQL");

  const item = readRepoText("src/app/api/pay-categories/[id]/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "parseIdParam",
    "rejectUnknownKeys",
    "updatePayCategory",
    "deletePayCategory",
    "ApiError",
    "404",
    "409",
    "400",
    "replacementCategoryId",
    "unassignEmployees",
    "deletedCategoryId",
    "moved",
    "employeeCount",
    "searchParams",
  ]) {
    assert.ok(item.includes(token), `PATCH/DELETE /api/pay-categories/[id] must use/export ${token}`);
  }
  assert.match(item, /export\s+async\s+function\s+PATCH[\s\S]*?requireApiManager\s*\(/, "PATCH /api/pay-categories/[id] must require a manager");
  assert.match(item, /export\s+async\s+function\s+DELETE[\s\S]*?requireApiManager\s*\(/, "DELETE /api/pay-categories/[id] must require a manager");
  assert.match(
    item,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"name"\s*,\s*"normalRateCents"\s*,\s*"sundayRateCents"\s*,\s*"publicHolidayRateCents"\s*\]\s*\)/,
    "PATCH /api/pay-categories/[id] must accept the subset of name/normalRateCents/sundayRateCents/publicHolidayRateCents",
  );
  assert.match(item, /NextResponse\.json\(\s*\{\s*payCategory\s*\}\s*\)/, "PATCH /api/pay-categories/[id] must return 200 { payCategory }");
  assert.match(item, /NextResponse\.json\(\s*\{[\s\S]{0,200}ok:\s*true[\s\S]{0,200}deletedCategoryId/, "DELETE success must return { ok: true, deletedCategoryId, replacementCategoryId, moved }");
  assert.doesNotMatch(item, /execute\s*\(|\.exec\s*\(/, "item route must not execute raw SQL");

  const employees = readRepoText("src/app/api/pay-categories/[id]/employees/route.ts");
  for (const token of [
    "requireApiManager",
    "parseJsonBody",
    "parseIdParam",
    "rejectUnknownKeys",
    "assignPayCategoryEmployees",
    "employeeIds",
    "Array.isArray",
    "ApiError",
    "400",
    "404",
  ]) {
    assert.ok(employees.includes(token), `PUT /api/pay-categories/[id]/employees must use/export ${token}`);
  }
  assert.match(employees, /export\s+async\s+function\s+PUT[\s\S]*?requireApiManager\s*\(/, "PUT /api/pay-categories/[id]/employees must require a manager");
  assert.match(
    employees,
    /rejectUnknownKeys\s*\(\s*body\s*,\s*\[\s*"employeeIds"\s*\]\s*\)/,
    "PUT /api/pay-categories/[id]/employees must accept exactly { employeeIds }",
  );
  assert.doesNotMatch(employees, /execute\s*\(|\.exec\s*\(/, "employees route must not execute raw SQL");

  const storeModule = readRepoText("src/lib/pay-categories-store.ts");
  assert.match(storeModule, /from\s+["']\.\/db["']/, "pay-categories-store must use the portable async SQL layer (getDb)");
  assert.doesNotMatch(
    storeModule,
    /node:(?:sqlite|fs)|from\s+["']\.\/node-sql["']/,
    "pay-categories-store must stay on the portable async SQL layer and never use node:sqlite/node:fs",
  );
  assert.match(storeModule, /db\.batch\s*\(/, "pay-categories-store must use atomic db.batch for multi-row assignment/delete mutations");
  for (const fn of [
    "listPayCategories",
    "createPayCategory",
    "updatePayCategory",
    "assignPayCategoryEmployees",
    "deletePayCategory",
  ]) {
    assert.match(storeModule, new RegExp(`export\\s+(?:async\\s+)?function\\s+${fn}\\b|export\\s+const\\s+${fn}\\b`), `pay-categories-store must export ${fn}`);
  }
  assert.doesNotMatch(storeModule, /console\.(?:log|error|warn)/, "pay-categories-store must not log secrets or payloads");

  const staffStore = readRepoText("src/lib/store.ts");
  assert.ok(staffStore.includes("payCategoryId"), "StaffRecord/store must include payCategoryId");
  assert.ok(staffStore.includes("payCategoryName"), "StaffRecord/store must include payCategoryName");
  assert.ok(staffStore.includes("pay_categories"), "staff store must join pay_categories for payCategoryName");
  assert.ok(staffStore.includes("pay_category_id"), "staff store must read/update pay_category_id");

  // Existing manager-only staff routes keep their allow-list unchanged (no category assignment via /api/staff).
  const staffCollection = readRepoText("src/app/api/staff/route.ts");
  const staffItem = readRepoText("src/app/api/staff/[id]/route.ts");
  for (const [label, source] of [
    ["/api/staff", staffCollection],
    ["/api/staff/[id]", staffItem],
  ]) {
    const match = source.match(/const\s+STAFF_FIELDS\s*=\s*\[([\s\S]*?)\]\s*as\s+const/);
    assert.ok(match, `${label} must keep its STAFF_FIELDS allow-list`);
    assert.ok(!match[1].includes("payCategory"), `${label} must not accept payCategoryId/payCategoryName fields`);
    assert.ok(!match[1].includes("pay_category"), `${label} must not accept pay_category fields`);
  }
});

test("AC-60 store: list/create/update default categories, exact validation, trimmed case-insensitive uniqueness and Normal-rate staff sync", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/pay-categories-store.ts");
      const staffStore = await import("./src/lib/store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const db = await getDb();
      const KEYS = ${JSON.stringify(PAY_CATEGORY_KEYS)};
      for (const name of [
        "listPayCategories",
        "createPayCategory",
        "updatePayCategory",
        "assignPayCategoryEmployees",
        "deletePayCategory",
      ]) {
        assert.equal(typeof store[name], "function", "pay-categories-store must export " + name);
      }
      const assertCategoryShape = (row, label) => {
        assert.deepEqual(Object.keys(row).sort(), KEYS, label + " must expose exactly the pinned PayCategory API keys");
        assert.ok(Number.isInteger(row.id) && row.id > 0);
        assert.equal(typeof row.name, "string");
        for (const key of ["normalRateCents", "sundayRateCents", "publicHolidayRateCents", "assignedEmployeeCount"]) {
          assert.ok(Number.isInteger(row[key]) && row[key] >= 0, label + "." + key + " must be a non-negative integer");
        }
      };
      const expectApiError = async (fn, status, label) => {
        let error = null;
        try {
          await fn();
        } catch (caught) {
          error = caught;
        }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " must return/throw status " + status + " (got " + error.status + ": " + error.message + ")");
        assert.ok(!/scrypt\\$|token_hash|password_hash/i.test(String(error.message)), label + " error must not leak internals");
      };

      const defaults = await store.listPayCategories();
      assert.equal(defaults.length, 3, "seed must expose exactly three default categories");
      assert.deepEqual(
        defaults.map((row) => ({
          id: row.id,
          name: row.name,
          normalRateCents: row.normalRateCents,
          sundayRateCents: row.sundayRateCents,
          publicHolidayRateCents: row.publicHolidayRateCents,
          assignedEmployeeCount: row.assignedEmployeeCount,
        })),
        [
          { id: 1, name: "Casual", normalRateCents: 3305, sundayRateCents: 4600, publicHolidayRateCents: 7200, assignedEmployeeCount: 0 },
          { id: 2, name: "Part-time(Employees)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0, assignedEmployeeCount: 0 },
          { id: 3, name: "Part-time(Managers)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0, assignedEmployeeCount: 0 },
        ],
        "GET list must be ordered by id with default names/rates/counts",
      );
      for (const row of defaults) assertCategoryShape(row, "default " + row.name);

      // Create trims name and returns 201-shaped six-field object with zero assignments.
      const created = await store.createPayCategory({
        name: "  Sunday Stars  ",
        normalRateCents: 3500,
        sundayRateCents: 4200,
        publicHolidayRateCents: 6500,
      });
      assertCategoryShape(created, "created category");
      assert.ok(Number(created.id) > 3);
      assert.equal(created.name, "Sunday Stars", "name must be stored trimmed");
      assert.equal(created.normalRateCents, 3500);
      assert.equal(created.sundayRateCents, 4200);
      assert.equal(created.publicHolidayRateCents, 6500);
      assert.equal(created.assignedEmployeeCount, 0);
      const listed = await store.listPayCategories();
      assert.equal(listed.length, 4);
      assert.deepEqual(listed.map((row) => row.name), ["Casual", "Part-time(Employees)", "Part-time(Managers)", "Sunday Stars"]);

      // Duplicate names are rejected case-insensitively with 409 and no row write.
      for (const duplicate of ["casual", "CASUAL", "  sunday stars  ", "Part-time(Employees)"]) {
        await expectApiError(
          () => store.createPayCategory({ name: duplicate, normalRateCents: 100, sundayRateCents: 100, publicHolidayRateCents: 100 }),
          409,
          "duplicate create " + JSON.stringify(duplicate),
        );
      }
      assert.equal((await store.listPayCategories()).length, 4, "rejected creates must not add rows");

      // Validation: non-empty name <=120, non-negative integer cents.
      const invalidCreate = [
        { name: "", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "   ", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "x".repeat(121), normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "Neg", normalRateCents: -1, sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "Frac", normalRateCents: 12.5, sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "Str", normalRateCents: "1200", sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "Null", normalRateCents: 0, sundayRateCents: null, publicHolidayRateCents: 0 },
        { name: "Unsafe", normalRateCents: Number.MAX_SAFE_INTEGER + 1, sundayRateCents: 0, publicHolidayRateCents: 0 },
        { name: "SundayNeg", normalRateCents: 0, sundayRateCents: -5, publicHolidayRateCents: 0 },
        { name: "PhFrac", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 1.2 },
      ];
      for (const payload of invalidCreate) {
        await expectApiError(() => store.createPayCategory(payload), 400, "invalid create " + JSON.stringify(payload));
      }
      assert.equal((await store.listPayCategories()).length, 4, "invalid creates must not add rows");
      assert.equal((await store.createPayCategory({ name: "x".repeat(120), normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 })).name.length, 120);

      // Assign Owen (id 2) and Tessa (id 3) to the custom category; normal rate 3500 syncs.
      const customId = Number(created.id);
      const assigned = await store.assignPayCategoryEmployees(customId, [2, 3]);
      assert.equal(assigned.ok, true);
      assert.equal(assigned.payCategory.id, customId);
      assert.equal(assigned.payCategory.assignedEmployeeCount, 2);
      assert.deepEqual(assigned.employeeIds, [2, 3]);
      assertCategoryShape(assigned.payCategory, "assigned category");
      const owen = await staffStore.getStaffById(2);
      const tessa = await staffStore.getStaffById(3);
      assert.equal(owen.payCategoryId, customId);
      assert.equal(owen.payCategoryName, "Sunday Stars");
      assert.equal(owen.hourlyRateCents, 3500, "assignment must sync hourly_rate_cents to category Normal rate");
      assert.equal(tessa.payCategoryId, customId);
      assert.equal(tessa.hourlyRateCents, 3500);

      // PATCH subset: name + Sunday/PH only leaves staff hourly rates untouched.
      const renamed = await store.updatePayCategory(customId, {
        name: "Sunday Superstars",
        sundayRateCents: 4700,
        publicHolidayRateCents: 7000,
      });
      assertCategoryShape(renamed, "updated category");
      assert.equal(renamed.name, "Sunday Superstars");
      assert.equal(renamed.normalRateCents, 3500);
      assert.equal(renamed.sundayRateCents, 4700);
      assert.equal(renamed.publicHolidayRateCents, 7000);
      assert.equal((await staffStore.getStaffById(2)).hourlyRateCents, 3500, "Sunday/PH edits must not alter staff hourly rates");
      assert.equal((await staffStore.getStaffById(3)).hourlyRateCents, 3500);

      // Changing Normal rate atomically updates every assigned employee.
      const raised = await store.updatePayCategory(customId, { normalRateCents: 3600 });
      assert.equal(raised.normalRateCents, 3600);
      assert.equal(Number((await db.prepare("SELECT hourly_rate_cents FROM employee_profiles WHERE user_id = 2").first()).hourly_rate_cents), 3600);
      assert.equal(Number((await db.prepare("SELECT hourly_rate_cents FROM employee_profiles WHERE user_id = 3").first()).hourly_rate_cents), 3600);
      assert.equal(Number((await db.prepare("SELECT hourly_rate_cents FROM employee_profiles WHERE user_id = 4").first()).hourly_rate_cents), 2950, "unassigned staff rate must stay unchanged");

      // PATCH validation/errors.
      await expectApiError(() => store.updatePayCategory(999999, { name: "Missing" }), 404, "missing category PATCH");
      await expectApiError(() => store.updatePayCategory(customId, { name: "casual" }), 409, "duplicate name PATCH");
      assert.equal((await staffStore.getStaffById(2)).hourlyRateCents, 3600, "failed duplicate rename must not change staff rates");
      await expectApiError(() => store.updatePayCategory(customId, { name: "" }), 400, "blank name PATCH");
      await expectApiError(() => store.updatePayCategory(customId, { name: "x".repeat(121) }), 400, "long name PATCH");
      await expectApiError(() => store.updatePayCategory(customId, { normalRateCents: -1 }), 400, "negative normal PATCH");
      await expectApiError(() => store.updatePayCategory(customId, { sundayRateCents: 10.5 }), 400, "fractional sunday PATCH");
      await expectApiError(() => store.updatePayCategory(customId, { publicHolidayRateCents: null }), 400, "null PH PATCH");
      assert.equal((await store.listPayCategories()).find((row) => row.id === customId).name, "Sunday Superstars", "failed PATCHes must not alter category");
      assert.equal(Number((await db.prepare("SELECT hourly_rate_cents FROM employee_profiles WHERE user_id = 2").first()).hourly_rate_cents), 3600);

      // Normal-rate change + duplicate name rejection must be atomic (no rate write on 409).
      const before = await db.prepare("SELECT hourly_rate_cents FROM employee_profiles WHERE user_id = 2").first();
      await expectApiError(() => store.updatePayCategory(customId, { name: "Part-time(Managers)", normalRateCents: 9999 }), 409);
      assert.equal(Number((await db.prepare("SELECT hourly_rate_cents FROM employee_profiles WHERE user_id = 2").first()).hourly_rate_cents), Number(before.hourly_rate_cents), "failed rename+rate update must not partially sync rates");
    `;
    runTsxCheck(code, {
      label: "AC-60 pay-category store CRUD/update validation",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-60 store: exact mass assignment/move/unassign/idempotence, input validation and atomic rollback", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/pay-categories-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const db = await getDb();
      const profile = async (userId) =>
        db.prepare("SELECT pay_category_id, hourly_rate_cents FROM employee_profiles WHERE user_id = ?").bind(userId).first();
      const expectApiError = async (fn, status, label) => {
        let error = null;
        try { await fn(); } catch (caught) { error = caught; }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " status (got " + error.status + ": " + error.message + ")");
      };
      const CATEGORY_1 = 1; // Casual 3305/4600/7200
      const CATEGORY_2 = 2; // Part-time(Employees) 0/0/0
      // Assign Owen(2) and Tessa(3) to Casual.
      const first = await store.assignPayCategoryEmployees(CATEGORY_1, [3, 2]);
      assert.equal(first.ok, true);
      assert.deepEqual(first.employeeIds, [2, 3], "returned membership must be sorted ascending unique ids");
      assert.equal(first.payCategory.id, CATEGORY_1);
      assert.equal(first.payCategory.assignedEmployeeCount, 2);
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 });
      assert.deepEqual(await profile(3), { pay_category_id: 1, hourly_rate_cents: 3305 });

      // Re-submit same list is idempotent (no duplicate assignment, same rates).
      const again = await store.assignPayCategoryEmployees(CATEGORY_1, [2, 3]);
      assert.deepEqual(again.employeeIds, [2, 3]);
      assert.equal(again.payCategory.assignedEmployeeCount, 2);
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 });
      assert.deepEqual(await profile(3), { pay_category_id: 1, hourly_rate_cents: 3305 });

      // Duplicates in input are deduplicated.
      const deduped = await store.assignPayCategoryEmployees(CATEGORY_1, [2, 2, 3, 3]);
      assert.deepEqual(deduped.employeeIds, [2, 3]);
      assert.equal(deduped.payCategory.assignedEmployeeCount, 2);

      // Move Tessa to Part-time(Employees): Owen stays in Casual, Tessa moves and rate becomes 0.
      const moved = await store.assignPayCategoryEmployees(CATEGORY_2, [3]);
      assert.deepEqual(moved.employeeIds, [3]);
      assert.equal(moved.payCategory.assignedEmployeeCount, 1);
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 }, "employees in other categories are untouched");
      assert.deepEqual(await profile(3), { pay_category_id: 2, hourly_rate_cents: 0 }, "moving employee gets new category Normal rate");
      const casualAfterMove = (await store.listPayCategories()).find((row) => row.id === CATEGORY_1);
      assert.equal(casualAfterMove.assignedEmployeeCount, 1);

      // Move Owen to category 2 alongside Tessa: Normal rate 0 applies; then category 2 list excluding Owen unassigns him retaining last synced rate 0.
      await store.assignPayCategoryEmployees(CATEGORY_2, [2, 3]);
      assert.deepEqual(await profile(2), { pay_category_id: 2, hourly_rate_cents: 0 });
      // Move Owen back to Casual (rate 3305), then unassign via empty list on Casual? No: exact membership list for category 2 [] leaves Owen (now in 1) untouched.
      await store.assignPayCategoryEmployees(CATEGORY_1, [2]);
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 });
      const cleared2 = await store.assignPayCategoryEmployees(CATEGORY_2, []);
      assert.deepEqual(cleared2.employeeIds, []);
      assert.equal(cleared2.payCategory.assignedEmployeeCount, 0);
      assert.deepEqual(await profile(3), { pay_category_id: null, hourly_rate_cents: 0 }, "omitted prior member becomes unassigned retaining last synced rate");
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 }, "listed employee in another category untouched");
      assert.equal((await store.listPayCategories()).find((row) => row.id === CATEGORY_2).assignedEmployeeCount, 0);

      // Unassigning from Casual retains last synced Normal rate 3305.
      const cleared1 = await store.assignPayCategoryEmployees(CATEGORY_1, []);
      assert.equal(cleared1.payCategory.assignedEmployeeCount, 0);
      assert.deepEqual(await profile(2), { pay_category_id: null, hourly_rate_cents: 3305 });
      assert.equal((await store.listPayCategories()).find((row) => row.id === CATEGORY_1).assignedEmployeeCount, 0);

      // Validation with zero writes.
      const beforeInvalid = JSON.stringify(await db.prepare("SELECT user_id, pay_category_id, hourly_rate_cents FROM employee_profiles ORDER BY user_id").all());
      await expectApiError(() => store.assignPayCategoryEmployees(999999, [2]), 404, "missing category assignment");
      for (const invalid of [[0], [-1], [1.5], ["2"], [null], [999999], [2, 999999]]) {
        await expectApiError(
          () => store.assignPayCategoryEmployees(CATEGORY_1, invalid),
          400,
          "invalid employeeIds " + JSON.stringify(invalid),
        );
      }
      assert.equal(
        JSON.stringify(await db.prepare("SELECT user_id, pay_category_id, hourly_rate_cents FROM employee_profiles ORDER BY user_id").all()),
        beforeInvalid,
        "invalid assignment payloads must change no profiles",
      );

      // Atomicity: a mid-batch profile update failure leaves no partial writes.
      await store.assignPayCategoryEmployees(CATEGORY_1, [2]);
      await db.prepare(
        "CREATE TRIGGER fail_assignment BEFORE UPDATE OF pay_category_id ON employee_profiles WHEN NEW.user_id = 3 BEGIN SELECT RAISE(ABORT, 'simulated assignment failure'); END",
      ).run();
      await assert.rejects(
        store.assignPayCategoryEmployees(CATEGORY_1, [2, 3]),
        /simulated assignment failure|abort|constraint/i,
        "failed batch must surface",
      );
      await db.prepare("DROP TRIGGER fail_assignment").run();
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 }, "failed batch must roll back Owen");
      assert.deepEqual(await profile(3), { pay_category_id: null, hourly_rate_cents: 0 }, "failed batch must roll back Tessa");

      // Atomicity on move: second category update failure does not leave prior category member removed/updated.
      await db.prepare(
        "CREATE TRIGGER fail_move BEFORE UPDATE OF pay_category_id ON employee_profiles WHEN NEW.user_id = 3 BEGIN SELECT RAISE(ABORT, 'simulated move failure'); END",
      ).run();
      await assert.rejects(
        store.assignPayCategoryEmployees(CATEGORY_2, [3]),
        /simulated move failure|abort|constraint/i,
      );
      await db.prepare("DROP TRIGGER fail_move").run();
      assert.deepEqual(await profile(3), { pay_category_id: null, hourly_rate_cents: 0 });
      assert.equal((await store.listPayCategories()).find((row) => row.id === CATEGORY_2).assignedEmployeeCount, 0);

      // Idempotent state recorded in GET list after failures.
      assert.equal((await store.listPayCategories()).find((row) => row.id === CATEGORY_1).assignedEmployeeCount, 1);
    `;
    runTsxCheck(code, {
      label: "AC-60 mass assignment store semantics/atomicity",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-60 store: delete replacement/unassign/unused/in-use/last-category guards, validation and atomic rollback", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/pay-categories-store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const db = await getDb();
      const profile = async (userId) =>
        db.prepare("SELECT pay_category_id, hourly_rate_cents FROM employee_profiles WHERE user_id = ?").bind(userId).first();
      const categories = async () =>
        (await store.listPayCategories()).map((row) => ({
          id: row.id,
          name: row.name,
          normalRateCents: row.normalRateCents,
          assignedEmployeeCount: row.assignedEmployeeCount,
        }));
      const expectApiError = async (fn, status, label) => {
        let error = null;
        try { await fn(); } catch (caught) { error = caught; }
        assert.ok(error, label + " must throw");
        assert.equal(Number(error.status), status, label + " status (got " + error.status + ": " + error.message + ")");
      };

      const created = await store.createPayCategory({
        name: "Delete Me",
        normalRateCents: 4000,
        sundayRateCents: 5000,
        publicHolidayRateCents: 8000,
      });
      const targetId = Number(created.id);
      await store.assignPayCategoryEmployees(targetId, [2, 3]);
      assert.deepEqual(await profile(2), { pay_category_id: targetId, hourly_rate_cents: 4000 });
      assert.deepEqual(await profile(3), { pay_category_id: targetId, hourly_rate_cents: 4000 });
      // Liam in Casual for unaffected assertion.
      await store.assignPayCategoryEmployees(1, [4]);
      const beforeInvalid = JSON.stringify(await profileRows());

      async function profileRows() {
        return db.prepare("SELECT user_id, pay_category_id, hourly_rate_cents FROM employee_profiles ORDER BY user_id").all();
      }

      // In-use without option -> 409 no writes.
      await expectApiError(() => store.deletePayCategory(targetId), 409, "delete in-use without choice");
      assert.equal(await profile(2).then((row) => row.pay_category_id), targetId);
      assert.equal((await categories()).some((row) => row.id === targetId), true);

      // Conflicting options -> 400 no writes.
      await expectApiError(
        () => store.deletePayCategory(targetId, { replacementCategoryId: 1, unassignEmployees: true }),
        400,
        "conflicting replacement+unassign",
      );
      // Invalid replacement ids -> 400/404 no writes.
      for (const invalid of [0, -1, 1.5, targetId]) {
        await expectApiError(
          () => store.deletePayCategory(targetId, { replacementCategoryId: invalid }),
          400,
          "invalid replacement id " + String(invalid),
        );
      }
      await expectApiError(
        () => store.deletePayCategory(targetId, { replacementCategoryId: 999999 }),
        404,
        "missing replacement category",
      );
      await expectApiError(() => store.deletePayCategory(999999), 404, "missing delete target");
      assert.equal(JSON.stringify(await profileRows()), beforeInvalid, "invalid/failed delete probes must make zero writes");
      assert.equal((await categories()).length, 4);

      // Replacement delete: move Owen/Tessa to Casual (Normal 3305), leave Liam unaffected in Casual, delete target.
      const replaced = await store.deletePayCategory(targetId, { replacementCategoryId: 1 });
      assert.deepEqual(replaced, {
        ok: true,
        deletedCategoryId: targetId,
        replacementCategoryId: 1,
        moved: { employeeCount: 2 },
      }, "replacement delete must return exact success shape");
      assert.deepEqual(await profile(2), { pay_category_id: 1, hourly_rate_cents: 3305 }, "moved employees get replacement Normal rate");
      assert.deepEqual(await profile(3), { pay_category_id: 1, hourly_rate_cents: 3305 });
      assert.deepEqual(await profile(4), { pay_category_id: 1, hourly_rate_cents: 3305 }, "existing replacement member keeps rate");
      assert.equal((await categories()).some((row) => row.id === targetId), false, "target category must be deleted");
      assert.equal((await categories()).find((row) => row.id === 1).assignedEmployeeCount, 3);

      // Unused category delete needs no option; moved 0.
      const unused = await store.createPayCategory({ name: "Unused", normalRateCents: 1, sundayRateCents: 2, publicHolidayRateCents: 3 });
      const unusedDeleted = await store.deletePayCategory(Number(unused.id));
      assert.deepEqual(unusedDeleted, {
        ok: true,
        deletedCategoryId: Number(unused.id),
        replacementCategoryId: null,
        moved: { employeeCount: 0 },
      });
      assert.equal((await categories()).some((row) => row.id === Number(unused.id)), false);

      // Explicit unassign delete: staff become NULL retaining last synced 3305.
      const unassigned = await store.deletePayCategory(1, { unassignEmployees: true });
      assert.deepEqual(unassigned, {
        ok: true,
        deletedCategoryId: 1,
        replacementCategoryId: null,
        moved: { employeeCount: 3 },
      }, "unassign delete must return exact success shape");
      for (const userId of [2, 3, 4]) {
        assert.deepEqual(await profile(userId), { pay_category_id: null, hourly_rate_cents: 3305 }, "unassigned employees keep last synced rate");
      }
      assert.equal((await categories()).some((row) => row.id === 1), false);

      // Atomicity: trigger failure on category delete rolls back moved employees.
      const atomic = await store.createPayCategory({ name: "Atomic Delete", normalRateCents: 4100, sundayRateCents: 5100, publicHolidayRateCents: 8100 });
      const atomicId = Number(atomic.id);
      await store.assignPayCategoryEmployees(atomicId, [5]);
      assert.deepEqual(await profile(5), { pay_category_id: atomicId, hourly_rate_cents: 4100 });
      await db.prepare(
        "CREATE TRIGGER fail_category_delete BEFORE DELETE ON pay_categories WHEN OLD.id = " + atomicId + " BEGIN SELECT RAISE(ABORT, 'simulated delete failure'); END",
      ).run();
      await assert.rejects(
        store.deletePayCategory(atomicId, { replacementCategoryId: 2 }),
        /simulated delete failure|abort|constraint/i,
      );
      await db.prepare("DROP TRIGGER fail_category_delete").run();
      assert.deepEqual(await profile(5), { pay_category_id: atomicId, hourly_rate_cents: 4100 }, "failed delete must roll back staff reassignment");
      assert.equal((await categories()).some((row) => row.id === atomicId), true, "failed delete must keep the category");

      // Last remaining category cannot be deleted (409) regardless of option, zero writes.
      const all = await categories();
      for (const row of all) {
        if (row.id !== atomicId) {
          // Unused remaining categories (2,3): plain delete.
          await store.deletePayCategory(row.id);
        }
      }
      assert.equal((await categories()).length, 1, "only one category remains");
      await store.assignPayCategoryEmployees(atomicId, [5, 6]);
      const beforeLast = JSON.stringify(await profileRows());
      await expectApiError(() => store.deletePayCategory(atomicId), 409, "last category delete plain");
      await expectApiError(
        () => store.deletePayCategory(atomicId, { unassignEmployees: true }),
        409,
        "last category delete with unassign",
      );
      assert.equal((await categories()).length, 1, "last category must remain after refused delete");
      assert.equal(JSON.stringify(await profileRows()), beforeLast, "refused last-category delete must make zero writes");
    `;
    runTsxCheck(code, {
      label: "AC-60 delete store semantics/validation/atomicity",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-60 Staff store sync: manager records expose payCategoryId/payCategoryName + derived rate, POST creates uncategorized, PATCH rejects conflicting assigned rates with no writes and keeps unrelated edits", () => {
  assertRepoFile("src/lib/pay-categories-store.ts", "Phase 14 requires src/lib/pay-categories-store.ts");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const code = `
      import assert from "node:assert/strict";
      const store = await import("./src/lib/pay-categories-store.ts");
      const staffStore = await import("./src/lib/store.ts");
      const { getDb } = await import("./src/lib/db.ts");
      const db = await getDb();
      const baseInput = (overrides = {}) => ({
        email: "phase14.staff@kestrel.test",
        role: "employee",
        active: true,
        firstName: "Phase",
        lastName: "Staff",
        preferredName: "Phase",
        phone: "0400 555 000",
        employmentType: "casual",
        startDate: "2026-12-30",
        primaryLocationId: 1,
        areaId: 1,
        hourlyRateCents: 3125,
        annualLeaveDays: 0,
        sickLeaveDays: 0,
        ...overrides,
      });

      // Seed staff are uncategorized and expose nullable category fields while keeping legacy fields/rates.
      const seeded = await staffStore.listStaff();
      assert.equal(seeded.length, 9);
      for (const person of seeded) {
        assert.ok(Object.prototype.hasOwnProperty.call(person, "payCategoryId"), "StaffRecord must include payCategoryId");
        assert.ok(Object.prototype.hasOwnProperty.call(person, "payCategoryName"), "StaffRecord must include payCategoryName");
        assert.equal(person.payCategoryId, null, person.email + " seeded category must be null");
        assert.equal(person.payCategoryName, null, person.email + " seeded categoryName must be null");
      }
      const owenBefore = seeded.find((row) => row.email === "owen@kestrel.test");
      assert.equal(owenBefore.hourlyRateCents, 3250);
      const tessaBefore = seeded.find((row) => row.email === "tessa@kestrel.test");
      assert.equal(tessaBefore.hourlyRateCents, 3000);

      // POST creates uncategorized staff with individual rate.
      const created = await staffStore.createStaffRecord(baseInput());
      assert.ok(created.id > 9);
      assert.equal(created.payCategoryId, null);
      assert.equal(created.payCategoryName, null);
      assert.equal(created.hourlyRateCents, 3125);
      const fetched = await staffStore.getStaffById(created.id);
      assert.equal(fetched.payCategoryId, null);
      assert.equal(fetched.hourlyRateCents, 3125);

      // Uncategorized staff keep editable individual rates.
      const tessaInput = { ...tessaBefore, hourlyRateCents: 3333, preferredName: "Tessa Edited" };
      delete tessaInput.payCategoryId;
      delete tessaInput.payCategoryName;
      const tessaUpdated = await staffStore.updateStaffRecord(tessaBefore.id, tessaInput);
      assert.equal(tessaUpdated.hourlyRateCents, 3333, "uncategorized staff hourly rate stays editable");
      assert.equal(tessaUpdated.preferredName, "Tessa Edited");
      assert.equal(tessaUpdated.payCategoryId, null);

      // Assign Owen to a custom category with Normal 3500.
      const category = await store.createPayCategory({
        name: "Staff Sync",
        normalRateCents: 3500,
        sundayRateCents: 4500,
        publicHolidayRateCents: 7000,
      });
      const categoryId = Number(category.id);
      await store.assignPayCategoryEmployees(categoryId, [owenBefore.id]);
      const owenAssigned = await staffStore.getStaffById(owenBefore.id);
      assert.equal(owenAssigned.payCategoryId, categoryId);
      assert.equal(owenAssigned.payCategoryName, "Staff Sync");
      assert.equal(owenAssigned.hourlyRateCents, 3500);
      const listedOwen = (await staffStore.listStaff({ q: "owen@kestrel.test" }))[0];
      assert.equal(listedOwen.payCategoryId, categoryId);
      assert.equal(listedOwen.payCategoryName, "Staff Sync");
      assert.equal(listedOwen.hourlyRateCents, 3500);

      // PATCH conflicting hourlyRateCents on assigned staff -> 409 with no writes.
      const owenInput = { ...owenAssigned };
      delete owenInput.payCategoryId;
      delete owenInput.payCategoryName;
      const dumpOwen = async () => {
        const row = await db.prepare("SELECT u.email, u.role, u.active, p.first_name, p.last_name, p.preferred_name, p.phone, p.employment_type, p.start_date, p.primary_location_id, p.area_id, p.hourly_rate_cents, p.annual_leave_days, p.sick_leave_days, p.pay_category_id FROM users u JOIN employee_profiles p ON p.user_id = u.id WHERE u.id = ?").bind(owenAssigned.id).first();
        return JSON.stringify(row);
      };
      const beforeConflict = await dumpOwen();
      let conflictError = null;
      try {
        await staffStore.updateStaffRecord(owenAssigned.id, {
          ...owenInput,
          preferredName: "Should Not Persist",
          hourlyRateCents: 4000,
        });
      } catch (caught) {
        conflictError = caught;
      }
      assert.ok(conflictError, "conflicting hourlyRateCents on assigned staff must be rejected");
      assert.equal(Number(conflictError.status), 409, "conflicting rate must use 409 (got " + conflictError.status + ": " + conflictError.message + ")");
      assert.equal(await dumpOwen(), beforeConflict, "conflicting rate rejection must write nothing");

      // Same-value rate + unrelated edits succeed and preserve category/derived rate.
      const owenEdited = await staffStore.updateStaffRecord(owenAssigned.id, {
        ...owenInput,
        preferredName: "Owen Updated",
        phone: "0400 777 888",
        hourlyRateCents: 3500,
      });
      assert.equal(owenEdited.preferredName, "Owen Updated");
      assert.equal(owenEdited.phone, "0400 777 888");
      assert.equal(owenEdited.payCategoryId, categoryId);
      assert.equal(owenEdited.payCategoryName, "Staff Sync");
      assert.equal(owenEdited.hourlyRateCents, 3500);

      // Omitted/unchanged rate from PATCH route passes existing rate; store still enforces category rate.
      const owenAfterCategoryUpdate = await store.updatePayCategory(categoryId, { normalRateCents: 3550 });
      assert.equal(owenAfterCategoryUpdate.normalRateCents, 3550);
      const owenRefreshed = await staffStore.getStaffById(owenAssigned.id);
      assert.equal(owenRefreshed.hourlyRateCents, 3550, "category normal edit must immediately reflect in Staff API");
      // Submitting stale 3500 now conflicts; submitting new 3550 succeeds.
      let staleError = null;
      try {
        await staffStore.updateStaffRecord(owenRefreshed.id, {
          ...owenInput,
          hourlyRateCents: 3500,
        });
      } catch (caught) {
        staleError = caught;
      }
      assert.ok(staleError && Number(staleError.status) === 409, "stale assigned rate must be rejected 409");
      const owenFinal = await staffStore.updateStaffRecord(owenRefreshed.id, {
        ...owenInput,
        preferredName: "Owen Final",
        hourlyRateCents: 3550,
      });
      assert.equal(owenFinal.hourlyRateCents, 3550);
      assert.equal(owenFinal.payCategoryId, categoryId);
      assert.equal(owenFinal.payCategoryName, "Staff Sync");
    `;
    runTsxCheck(code, {
      label: "AC-60 Staff store sync/rejection",
      env: { DATABASE_PATH: dbPath },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});
