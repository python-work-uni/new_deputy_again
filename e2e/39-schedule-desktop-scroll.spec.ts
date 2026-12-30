import { test, expect } from "@playwright/test";
import { SEED_MANAGER_EMAIL, SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import { cleanupShifts, loadDirectory, managerClient } from "./support/phase2";

const DESKTOP = { width: 1280, height: 800 };

test.describe("Desktop schedule layout and sticky headers", () => {
  test("matched split-pane workspace keeps week nav and day headers sticky while scrolling and supports dragging to bottom area", async ({
    page,
  }) => {
    const manager = await managerClient();
    const dir = await loadDirectory(manager);
    const weekStart = "2027-06-07"; // Monday far in future to avoid seed overlap
    const createdShiftIds: number[] = [];

    try {
      const loadRes = await manager.post("/api/schedule/load-defaults", {
        data: { weekStart, locationId: dir.locationId("Digipark Sydney") },
      });
      expect(loadRes.status).toBe(200);
      const schedRes = await manager.get(`/api/schedule?weekStart=${weekStart}`);
      expect(schedRes.status).toBe(200);
      const shifts = (schedRes.json()?.shifts ?? []) as Array<{ id: number }>;
      for (const s of shifts) createdShiftIds.push(Number(s.id));
      expect(createdShiftIds.length).toBeGreaterThanOrEqual(30);

      await page.setViewportSize(DESKTOP);
      await signIn(page, SEED_MANAGER_EMAIL, SEED_PASSWORD);
      await page.goto(`/schedule?weekStart=${weekStart}`);

      const weekGrid = page.locator('[data-testid="week-grid"]');
      const employeeList = page.locator('[data-testid="employee-list"]');
      const areaBands = page.locator('[data-testid="area-band"]');

      await expect(weekGrid).toBeVisible();
      await expect(employeeList).toBeVisible();
      expect(await areaBands.count()).toBeGreaterThanOrEqual(6);
      await expectNoHorizontalOverflow(page, "desktop schedule top");

      // 1. Both panes share a generous viewport-matched max-height (no tiny calc(100vh - 470px) clip
      //    and no mismatched bottom void under the schedule grid).
      const layoutMetrics = await page.evaluate(() => {
        const grid = document.querySelector('[data-testid="week-grid"]') as HTMLElement;
        const side = document.querySelector('[data-testid="employee-list"]') as HTMLElement;
        const items = side.querySelector(".hl-sched-employee-items") as HTMLElement;
        const gridStyle = window.getComputedStyle(grid);
        const sideStyle = window.getComputedStyle(side);
        const itemsStyle = window.getComputedStyle(items);
        const gridRect = grid.getBoundingClientRect();
        return {
          gridTop: gridRect.top,
          gridHeight: gridRect.height,
          gridMaxHeight: parseFloat(gridStyle.maxHeight),
          sideMaxHeight: parseFloat(sideStyle.maxHeight),
          itemsOverflowY: itemsStyle.overflowY,
          gridScrollHeight: grid.scrollHeight,
          gridClientHeight: grid.clientHeight,
        };
      });

      expect(layoutMetrics.gridMaxHeight).toBeGreaterThanOrEqual(480);
      expect(Math.abs(layoutMetrics.gridMaxHeight - layoutMetrics.sideMaxHeight)).toBeLessThanOrEqual(1);
      expect(layoutMetrics.gridTop + layoutMetrics.gridHeight).toBeLessThanOrEqual(DESKTOP.height + 2);
      expect(layoutMetrics.itemsOverflowY).toBe("auto");

      // 2. Scroll the schedule grid down to the bottom area band and confirm week nav + all 7 day headers stay pinned.
      await weekGrid.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
      });
      const gridScrollTop = await weekGrid.evaluate((el) => el.scrollTop);
      expect(gridScrollTop).toBeGreaterThan(100);

      const stickyMetrics = await page.evaluate(() => {
        const grid = document.querySelector('[data-testid="week-grid"]') as HTMLElement;
        const stickyHead = grid.querySelector(".hl-sched-sticky-head") as HTMLElement;
        const gridRect = grid.getBoundingClientRect();
        const headRect = stickyHead.getBoundingClientRect();
        return {
          position: window.getComputedStyle(stickyHead).position,
          deltaTop: Math.abs(headRect.top - gridRect.top),
          headTop: headRect.top,
          headBottom: headRect.bottom,
        };
      });
      expect(stickyMetrics.position).toBe("sticky");
      expect(stickyMetrics.deltaTop).toBeLessThanOrEqual(2);
      expect(stickyMetrics.headTop).toBeGreaterThanOrEqual(0);
      expect(stickyMetrics.headBottom).toBeGreaterThan(stickyMetrics.headTop);

      const dayCols = page.locator('[data-testid="day-column"]');
      await expect(dayCols).toHaveCount(7);
      for (let i = 0; i < 7; i += 1) {
        const box = await dayCols.nth(i).boundingBox();
        expect(box).toBeTruthy();
        expect(box!.y).toBeGreaterThanOrEqual(stickyMetrics.headTop - 1);
        expect(box!.y + box!.height).toBeLessThanOrEqual(stickyMetrics.headBottom + 2);
      }

      // 3. Dragging an employee from the left sidebar onto a shift in the bottom area band works smoothly.
      const lastBand = areaBands.last();
      const targetShift = lastBand.locator('[data-testid="shift-block"]').first();
      await expect(targetShift).toBeVisible();
      const targetShiftId = await targetShift.getAttribute("data-shift-id");
      const firstEmployee = employeeList.locator('[data-testid="employee-list-item"]').first();
      const employeeName = (await firstEmployee.locator(".hl-sched-employee-name").innerText()).trim();

      const [assignRes] = await Promise.all([
        page.waitForResponse(
          (res) =>
            res.url().includes(`/api/shifts/${targetShiftId}`) &&
            res.request().method() === "PATCH",
        ),
        firstEmployee.dragTo(targetShift),
      ]);
      expect(assignRes.status()).toBe(200);
      await expect(
        page.locator(`[data-testid="shift-block"][data-shift-id="${targetShiftId}"]`),
      ).toContainText(employeeName);
      await expectNoHorizontalOverflow(page, "desktop schedule scrolled bottom");
    } finally {
      await cleanupShifts(manager, createdShiftIds);
    }
  });
});
