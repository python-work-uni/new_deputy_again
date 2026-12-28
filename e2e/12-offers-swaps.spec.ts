/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "@playwright/test";
import {
  cleanupShifts,
  createShift,
  createTemporaryLocation,
  deleteLocationQuietly,
  employeeClient,
  gotoWithQuery,
  loadDirectory,
  managerClient,
} from "./support/phase2";
import { expectJsonContent, expectJsonError } from "./support/assertions";
import { SEED_PASSWORD } from "./support/env";
import { expectNoHorizontalOverflow, signIn } from "./support/ui";
import { execSql, queryOne } from "./support/db";

// AC-16 shift offers/coverage and AC-17 shift swaps: API state machines,
// conflict re-validation with no partial changes, notifications and UI dialogs.

async function notificationsOf(client: any): Promise<Array<Record<string, any>>> {
  const res = await client.get("/api/notifications");
  expect(res.status, res.text).toBe(200);
  return (expectJsonContent(res, 200).notifications ?? []) as Array<Record<string, any>>;
}

function hasNotification(
  notifications: Array<Record<string, any>>,
  type: string,
  entityId?: number | string,
): boolean {
  return notifications.some(
    (n) => n.type === type && (entityId === undefined || Number(n.entityId) === Number(entityId)),
  );
}

async function selectOptionContaining(select: any, text: string): Promise<void> {
  const options: string[] = await select.locator("option").allTextContents();
  const index = options.findIndex((option) => option.toLowerCase().includes(text.toLowerCase()));
  expect(index, `expected an option containing ${text} (found: ${options.join(" | ")})`).toBeGreaterThanOrEqual(0);
  await select.selectOption({ index });
}

test("AC-16 API: shift offer named/location flows, accept/approve/withdraw/decline, conflict block, eligibility and notifications", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const sora = await employeeClient("sora@kestrel.test");
  const weekStart = "2027-08-02";
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const guestDesk = dir.areaId("Guest Experience");
  const createdShifts: Array<number | string> = [];
  let liamDeactivated = false;
  const tempLocation = await createTemporaryLocation(manager, "AC16 Temp Location");
  const soraId = dir.staffId("sora@kestrel.test");
  let soraMoved = false;
  const notificationMaxId = Number(
    queryOne("SELECT COALESCE(MAX(id), 0) AS max_id FROM notifications")?.max_id ?? 0,
  );
  try {
    const moveSora = await manager.patch(`/api/staff/${soraId}`, {
      data: { primaryLocationId: tempLocation.id },
    });
    expectJsonContent(moveSora, 200);
    soraMoved = true;
    const shiftA = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-02",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC16 shift A",
      status: "published",
    });
    createdShifts.push(shiftA.id);
    const shiftC = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-03",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC16 shift C conflict",
      status: "published",
    });
    createdShifts.push(shiftC.id);
    const shiftD = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-04",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC16 shift D location",
      status: "published",
    });
    createdShifts.push(shiftD.id);
    const shiftE = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-05",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC16 shift E withdraw",
      status: "published",
    });
    createdShifts.push(shiftE.id);
    const draftShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-06",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC16 draft offer rejected",
      status: "draft",
    });
    createdShifts.push(draftShift.id);

    // Draft or foreign-owner shifts cannot be offered.
    expectJsonError(
      await owen.post("/api/shift-offers", {
        data: { shiftId: draftShift.id, targetType: "employee", targetEmployeeId: dir.staffId("tessa@kestrel.test") },
      }),
      409,
    );
    expectJsonError(
      await tessa.post("/api/shift-offers", {
        data: { shiftId: shiftA.id, targetType: "employee", targetEmployeeId: dir.staffId("owen@kestrel.test") },
      }),
      403,
    );

    // Named coworker offer: pending, accept, manager approve reassigns only after approval.
    const offerRes = await owen.post("/api/shift-offers", {
      data: {
        shiftId: shiftA.id,
        targetType: "employee",
        targetEmployeeId: dir.staffId("tessa@kestrel.test"),
        note: "AC16 can you cover?",
      },
    });
    expect(offerRes.status, offerRes.text).toBe(201);
    const offer = expectJsonContent(offerRes, 201).offer;
    expect(offer.status).toBe("pending");
    expect(Number(offer.originalEmployeeId)).toBe(dir.staffId("owen@kestrel.test"));
    expect(Number(offer.targetEmployeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(Number((await manager.get(`/api/shifts/${shiftA.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    expect(hasNotification(await notificationsOf(tessa), "offer_received", offer.id)).toBe(true);

    const tessaOffers = expectJsonContent(await tessa.get("/api/shift-offers"), 200).offers as Array<any>;
    const tessaEligible = tessaOffers.find((o) => Number(o.id) === Number(offer.id));
    expect(tessaEligible?.canAccept).toBe(true);
    const soraOffers = expectJsonContent(await sora.get("/api/shift-offers"), 200).offers as Array<any>;
    expect(soraOffers.some((o) => Number(o.id) === Number(offer.id))).toBe(false);
    expectJsonError(await sora.post(`/api/shift-offers/${offer.id}/accept`, { data: {} }), 403);
    expectJsonError(await owen.post(`/api/shift-offers/${offer.id}/accept`, { data: {} }), 403);

    const acceptRes = await tessa.post(`/api/shift-offers/${offer.id}/accept`, { data: {} });
    expect(acceptRes.status, acceptRes.text).toBe(200);
    const accepted = expectJsonContent(acceptRes, 200).offer;
    expect(accepted.status).toBe("accepted");
    expect(Number(accepted.acceptedBy)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(hasNotification(await notificationsOf(owen), "offer_accepted", offer.id)).toBe(true);
    const stillOwen = expectJsonContent(await manager.get(`/api/shifts/${shiftA.id}`), 200).shift;
    expect(Number(stillOwen.employeeId)).toBe(dir.staffId("owen@kestrel.test"));

    // Duplicate active offer on same shift rejected.
    expectJsonError(
      await owen.post("/api/shift-offers", {
        data: { shiftId: shiftA.id, targetType: "location" },
      }),
      409,
    );

    const approveRes = await manager.post(`/api/shift-offers/${offer.id}/approve`, {
      data: { note: "Approved AC16" },
    });
    expect(approveRes.status, approveRes.text).toBe(200);
    const approvedBody = expectJsonContent(approveRes, 200);
    expect(approvedBody.offer.status).toBe("approved");
    expect(approvedBody.offer.managerNote).toBe("Approved AC16");
    expect(Number(approvedBody.shift.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(Array.isArray(approvedBody.warnings)).toBe(true);
    expect(hasNotification(await notificationsOf(owen), "offer_approved", offer.id)).toBe(true);
    expect(hasNotification(await notificationsOf(tessa), "shift_assigned", shiftA.id)).toBe(true);
    const tessaCalendar = expectJsonContent(await tessa.get(`/api/calendar?weekStart=${weekStart}`), 200);
    expect((tessaCalendar.shifts as Array<any>).some((s) => Number(s.id) === Number(shiftA.id))).toBe(true);

    // Conflict block: approval re-runs AC-11 checks, fails with no partial change, then can be declined.
    const cOfferRes = await owen.post("/api/shift-offers", {
      data: {
        shiftId: shiftC.id,
        targetType: "employee",
        targetEmployeeId: dir.staffId("tessa@kestrel.test"),
      },
    });
    expect(cOfferRes.status, cOfferRes.text).toBe(201);
    const cOffer = expectJsonContent(cOfferRes, 201).offer;
    expect((await tessa.post(`/api/shift-offers/${cOffer.id}/accept`, { data: {} })).status).toBe(200);
    const tessaConflictShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-03",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC16 tessa conflict",
      status: "published",
    });
    createdShifts.push(tessaConflictShift.id);
    const conflictApprove = await manager.post(`/api/shift-offers/${cOffer.id}/approve`, { data: {} });
    expectJsonError(conflictApprove, 409);
    expect(String(conflictApprove.json()?.error ?? "")).toMatch(/overlap|conflict/i);
    const cShiftAfter = expectJsonContent(await manager.get(`/api/shifts/${shiftC.id}`), 200).shift;
    expect(Number(cShiftAfter.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
    const cOffersAfter = expectJsonContent(await manager.get("/api/shift-offers"), 200).offers as Array<any>;
    expect(cOffersAfter.find((o) => Number(o.id) === Number(cOffer.id))?.status).toBe("accepted");
    const declineRes = await manager.post(`/api/shift-offers/${cOffer.id}/decline`, {
      data: { note: "Declined AC16" },
    });
    expect(declineRes.status, declineRes.text).toBe(200);
    expect(expectJsonContent(declineRes, 200).offer.status).toBe("declined");
    expect(hasNotification(await notificationsOf(owen), "offer_declined", cOffer.id)).toBe(true);

    // Location offer eligibility: KP coworker can accept, NQ coworker cannot, offerer cannot.
    const locOfferRes = await owen.post("/api/shift-offers", {
      data: { shiftId: shiftD.id, targetType: "location", note: "AC16 whole location" },
    });
    expect(locOfferRes.status, locOfferRes.text).toBe(201);
    const locOffer = expectJsonContent(locOfferRes, 201).offer;
    expect(locOffer.targetType).toBe("location");
    expect(Number(locOffer.targetLocationId)).toBe(locationKp);
    expectJsonError(await sora.post(`/api/shift-offers/${locOffer.id}/accept`, { data: {} }), 403);
    expectJsonError(await owen.post(`/api/shift-offers/${locOffer.id}/accept`, { data: {} }), 403);
    const locAccept = await tessa.post(`/api/shift-offers/${locOffer.id}/accept`, { data: {} });
    expect(locAccept.status, locAccept.text).toBe(200);
    expect(expectJsonContent(locAccept, 200).offer.status).toBe("accepted");
    expectJsonError(await owen.post(`/api/shift-offers/${locOffer.id}/withdraw`, { data: {} }), 409);
    const locDecline = await manager.post(`/api/shift-offers/${locOffer.id}/decline`, {
      data: { note: "Declined location offer" },
    });
    expect(locDecline.status, locDecline.text).toBe(200);

    // Withdraw pending offer leaves shift unchanged; withdrawn cannot be accepted.
    const withdrawOfferRes = await owen.post("/api/shift-offers", {
      data: { shiftId: shiftE.id, targetType: "location", note: "AC16 withdraw" },
    });
    expect(withdrawOfferRes.status, withdrawOfferRes.text).toBe(201);
    const withdrawOffer = expectJsonContent(withdrawOfferRes, 201).offer;
    const withdrawn = await owen.post(`/api/shift-offers/${withdrawOffer.id}/withdraw`, { data: {} });
    expect(withdrawn.status, withdrawn.text).toBe(200);
    expect(expectJsonContent(withdrawn, 200).offer.status).toBe("withdrawn");
    expectJsonError(await tessa.post(`/api/shift-offers/${withdrawOffer.id}/accept`, { data: {} }), 409);
    expect(Number((await manager.get(`/api/shifts/${shiftE.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );

    // Inactive target rejected.
    const liam = dir.staffByEmail("liam@kestrel.test");
    expect(
      (await manager.patch(`/api/staff/${liam.id}`, { data: { active: false } })).status,
    ).toBe(200);
    liamDeactivated = true;
    const activeCheck = await owen.post("/api/shift-offers", {
      data: { shiftId: shiftE.id, targetType: "employee", targetEmployeeId: liam.id },
    });
    expectJsonError(activeCheck, [400, 404, 409]);
  } finally {
    if (liamDeactivated) {
      const liam = dir.staffByEmail("liam@kestrel.test");
      try {
        await manager.patch(`/api/staff/${liam.id}`, { data: { active: true } });
      } catch {
        // cleanup best-effort
      }
    }
    if (soraMoved) {
      try {
        await manager.patch(`/api/staff/${soraId}`, {
          data: { primaryLocationId: locationKp },
        });
      } catch {
        // cleanup best-effort
      }
    }
    await cleanupShifts(manager, createdShifts);
    await deleteLocationQuietly(manager, tempLocation.id);
    execSql("DELETE FROM notifications WHERE id > ?", notificationMaxId);
  }
});

test("AC-17 API: swap request/accept/atomic approval, conflict rollback, decline/withdraw unchanged, auth and notifications", async () => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const sora = await employeeClient("sora@kestrel.test");
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const guestDesk = dir.areaId("Guest Experience");
  const createdShifts: Array<number | string> = [];
  try {
    // Main swap.
    const owenA = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-09",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC17 A",
      status: "published",
    });
    createdShifts.push(owenA.id);
    const tessaB = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-10",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 B",
      status: "published",
    });
    createdShifts.push(tessaB.id);
    const swapRes = await owen.post("/api/shift-swaps", {
      data: { requesterShiftId: owenA.id, targetShiftId: tessaB.id, note: "AC17 swap please" },
    });
    expect(swapRes.status, swapRes.text).toBe(201);
    const swap = expectJsonContent(swapRes, 201).swap;
    expect(swap.status).toBe("pending");
    expect(hasNotification(await notificationsOf(tessa), "swap_requested", swap.id)).toBe(true);
    // Shifts unchanged, duplicate active swap rejected.
    expect(Number((await manager.get(`/api/shifts/${owenA.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    expect(Number((await manager.get(`/api/shifts/${tessaB.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("tessa@kestrel.test"),
    );
    expectJsonError(
      await owen.post("/api/shift-swaps", {
        data: { requesterShiftId: owenA.id, targetShiftId: tessaB.id },
      }),
      409,
    );
    // Authorization and state guards.
    expectJsonError(await sora.post(`/api/shift-swaps/${swap.id}/accept`, { data: {} }), 403);
    expectJsonError(await owen.post(`/api/shift-swaps/${swap.id}/accept`, { data: {} }), 403);
    expectJsonError(await tessa.post(`/api/shift-swaps/${swap.id}/approve`, { data: {} }), 403);
    expectJsonError(await manager.post(`/api/shift-swaps/${swap.id}/decline`, { data: {} }), 409);

    const acceptSwap = await tessa.post(`/api/shift-swaps/${swap.id}/accept`, { data: {} });
    expect(acceptSwap.status, acceptSwap.text).toBe(200);
    expect(expectJsonContent(acceptSwap, 200).swap.status).toBe("accepted");
    expect(hasNotification(await notificationsOf(owen), "swap_accepted", swap.id)).toBe(true);
    expect(Number((await manager.get(`/api/shifts/${owenA.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );

    const approveSwap = await manager.post(`/api/shift-swaps/${swap.id}/approve`, {
      data: { note: "Approved AC17" },
    });
    expect(approveSwap.status, approveSwap.text).toBe(200);
    const approved = expectJsonContent(approveSwap, 200);
    expect(approved.swap.status).toBe("approved");
    expect(approved.swap.managerNote).toBe("Approved AC17");
    expect(Array.isArray(approved.shifts)).toBe(true);
    expect(Number(approved.shifts.find((s: any) => Number(s.id) === Number(owenA.id)).employeeId)).toBe(
      dir.staffId("tessa@kestrel.test"),
    );
    expect(Number(approved.shifts.find((s: any) => Number(s.id) === Number(tessaB.id)).employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    expect(hasNotification(await notificationsOf(owen), "swap_approved", swap.id)).toBe(true);
    expect(hasNotification(await notificationsOf(tessa), "swap_approved", swap.id)).toBe(true);

    // Conflict block: no partial change, swap remains accepted, manager can decline.
    const owenC = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-11",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC17 C",
      status: "published",
    });
    createdShifts.push(owenC.id);
    const tessaD = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-12",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 D",
      status: "published",
    });
    createdShifts.push(tessaD.id);
    const conflictSwapRes = await owen.post("/api/shift-swaps", {
      data: { requesterShiftId: owenC.id, targetShiftId: tessaD.id },
    });
    expect(conflictSwapRes.status, conflictSwapRes.text).toBe(201);
    const conflictSwap = expectJsonContent(conflictSwapRes, 201).swap;
    expect((await tessa.post(`/api/shift-swaps/${conflictSwap.id}/accept`, { data: {} })).status).toBe(200);
    const tessaExtra = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-11",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 conflict for tessa",
      status: "published",
    });
    createdShifts.push(tessaExtra.id);
    const blocked = await manager.post(`/api/shift-swaps/${conflictSwap.id}/approve`, { data: {} });
    expectJsonError(blocked, 409);
    expect(String(blocked.json()?.error ?? "")).toMatch(/overlap|conflict/i);
    const cAfter = expectJsonContent(await manager.get(`/api/shifts/${owenC.id}`), 200).shift;
    const dAfter = expectJsonContent(await manager.get(`/api/shifts/${tessaD.id}`), 200).shift;
    expect(Number(cAfter.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
    expect(Number(dAfter.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    const swapsAfterBlock = expectJsonContent(await manager.get("/api/shift-swaps"), 200).swaps as Array<any>;
    expect(swapsAfterBlock.find((s) => Number(s.id) === Number(conflictSwap.id))?.status).toBe("accepted");
    const managerDecline = await manager.post(`/api/shift-swaps/${conflictSwap.id}/decline`, {
      data: { note: "Declined AC17" },
    });
    expect(managerDecline.status, managerDecline.text).toBe(200);
    expect(expectJsonContent(managerDecline, 200).swap.status).toBe("declined");
    expect(hasNotification(await notificationsOf(owen), "swap_declined", conflictSwap.id)).toBe(true);
    expect(hasNotification(await notificationsOf(tessa), "swap_declined", conflictSwap.id)).toBe(true);

    // Target decline leaves both shifts unchanged.
    const owenE = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-16",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC17 E",
      status: "published",
    });
    createdShifts.push(owenE.id);
    const tessaF = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-17",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 F",
      status: "published",
    });
    createdShifts.push(tessaF.id);
    const declineSwapRes = await owen.post("/api/shift-swaps", {
      data: { requesterShiftId: owenE.id, targetShiftId: tessaF.id },
    });
    expect(declineSwapRes.status, declineSwapRes.text).toBe(201);
    const declineSwap = expectJsonContent(declineSwapRes, 201).swap;
    const targetDecline = await tessa.post(`/api/shift-swaps/${declineSwap.id}/decline`, { data: {} });
    expect(targetDecline.status, targetDecline.text).toBe(200);
    expect(expectJsonContent(targetDecline, 200).swap.status).toBe("declined");
    expect(hasNotification(await notificationsOf(owen), "swap_declined", declineSwap.id)).toBe(true);
    expect(Number((await manager.get(`/api/shifts/${owenE.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    expect(Number((await manager.get(`/api/shifts/${tessaF.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("tessa@kestrel.test"),
    );

    // Withdraw accepted swap leaves both unchanged; withdrawn cannot be accepted again.
    const owenG = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-18",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC17 G",
      status: "published",
    });
    createdShifts.push(owenG.id);
    const tessaH = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-19",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 H",
      status: "published",
    });
    createdShifts.push(tessaH.id);
    const withdrawSwapRes = await owen.post("/api/shift-swaps", {
      data: { requesterShiftId: owenG.id, targetShiftId: tessaH.id },
    });
    expect(withdrawSwapRes.status, withdrawSwapRes.text).toBe(201);
    const withdrawSwap = expectJsonContent(withdrawSwapRes, 201).swap;
    expect((await tessa.post(`/api/shift-swaps/${withdrawSwap.id}/accept`, { data: {} })).status).toBe(200);
    expectJsonError(await tessa.post(`/api/shift-swaps/${withdrawSwap.id}/withdraw`, { data: {} }), 403);
    const withdrew = await owen.post(`/api/shift-swaps/${withdrawSwap.id}/withdraw`, { data: {} });
    expect(withdrew.status, withdrew.text).toBe(200);
    expect(expectJsonContent(withdrew, 200).swap.status).toBe("withdrawn");
    expect(hasNotification(await notificationsOf(tessa), "swap_withdrawn", withdrawSwap.id)).toBe(true);
    expectJsonError(await tessa.post(`/api/shift-swaps/${withdrawSwap.id}/accept`, { data: {} }), 409);
    expect(Number((await manager.get(`/api/shifts/${owenG.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    expect(Number((await manager.get(`/api/shifts/${tessaH.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("tessa@kestrel.test"),
    );
  } finally {
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-16 UI: employee sends offer, coworker accepts, manager approves in review dialog", async ({ page }) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-08-23";
  const locationKp = dir.locationId("Digipark Sydney");
  const createdShifts: Array<number | string> = [];
  try {
    const shift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-23",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: dir.areaId("Manager/Supervisor"),
      notes: "AC16 UI offer shift",
      status: "published",
    });
    createdShifts.push(shift.id);

    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const card = page.locator(`[data-testid="calendar-shift"][data-shift-id="${shift.id}"]`);
    await card.getByRole("button", { name: /^offer shift$/i }).click();
    const offerDialog = page.getByRole("dialog", { name: /^offer shift$/i });
    await expect(offerDialog).toBeVisible();
    await offerDialog.getByLabel(/^offer to$/i).selectOption({ label: "Tessa Brooks" });
    await offerDialog.getByLabel(/^note$/i).fill("AC16 UI can you cover?");
    await offerDialog.getByRole("button", { name: /^send offer$/i }).click();
    await expect(offerDialog).toBeHidden();
    await expect(card).toContainText(/offer pending/i);
    await expect(card.getByRole("button", { name: /^withdraw offer$/i })).toBeVisible();
    const offers = expectJsonContent(await manager.get("/api/shift-offers"), 200).offers as Array<any>;
    const offer = offers.find((o) => Number(o.shiftId) === Number(shift.id));
    expect(offer?.status).toBe("pending");
    expect(Number(offer?.targetEmployeeId)).toBe(dir.staffId("tessa@kestrel.test"));

    // Coworker Tessa accepts the offer.
    await page.context().clearCookies();
    await signIn(page, "tessa@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const incoming = page.locator('[data-testid="incoming-offers"]');
    await expect(incoming).toBeVisible();
    const offerCard = incoming.locator(`[data-testid="incoming-offer"][data-offer-id="${offer.id}"]`);
    await expect(offerCard).toBeVisible();
    await expect(offerCard).toContainText(/Owen/i);
    await expect(offerCard).toContainText(/AC16 UI can you cover\?/);
    await offerCard.getByRole("button", { name: /^accept offer$/i }).click();
    const afterAccept = expectJsonContent(await manager.get("/api/shift-offers"), 200).offers as Array<any>;
    expect(afterAccept.find((o) => Number(o.id) === Number(offer.id))?.status).toBe("accepted");
    expect(Number((await manager.get(`/api/shifts/${shift.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );

    // Manager reviews and approves.
    await page.context().clearCookies();
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const reviewItem = page.locator(
      `[data-testid="review-item"][data-kind="offer"][data-id="${offer.id}"]`,
    );
    await expect(reviewItem).toBeVisible();
    await reviewItem.getByRole("button", { name: /^review$/i }).click();
    const reviewDialog = page.getByRole("dialog", { name: /^review shift offer$/i });
    await expect(reviewDialog).toBeVisible();
    await expect(reviewDialog).toContainText(/Owen/i);
    await expect(reviewDialog).toContainText(/Tessa/i);
    await expect(reviewDialog).toContainText(/AC16 UI can you cover\?/);
    await reviewDialog.getByLabel(/^manager note$/i).fill("Approved UI AC16");
    await reviewDialog.getByRole("button", { name: /^approve$/i }).click();
    await expect(reviewDialog).toBeHidden();
    await expect(
      page.locator(`[data-testid="review-item"][data-kind="offer"][data-id="${offer.id}"]`),
    ).toHaveCount(0);
    const approved = expectJsonContent(await manager.get(`/api/shifts/${shift.id}`), 200).shift;
    expect(Number(approved.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    await expect(
      page.locator(
        `[data-testid="shift-block"][data-shift-id="${shift.id}"][data-employee-id="${dir.staffId("tessa@kestrel.test")}"]`,
      ),
    ).toBeVisible();
  } finally {
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-17 UI: swap request/accept, manager review compares slots, conflict alert, mobile dialog and approval", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const weekStart = "2027-08-30";
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const guestDesk = dir.areaId("Guest Experience");
  const createdShifts: Array<number | string> = [];
  try {
    const owenShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-08-30",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: "AC17 UI owen",
      status: "published",
    });
    createdShifts.push(owenShift.id);
    const tessaShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-31",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 UI tessa",
      status: "published",
    });
    createdShifts.push(tessaShift.id);

    await signIn(page, "owen@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const card = page.locator(`[data-testid="calendar-shift"][data-shift-id="${owenShift.id}"]`);
    await card.getByRole("button", { name: /^request swap$/i }).click();
    const swapDialog = page.getByRole("dialog", { name: /^request swap$/i });
    await expect(swapDialog).toBeVisible();
    await selectOptionContaining(swapDialog.getByLabel(/^swap with$/i), "Tessa Brooks");
    await swapDialog.getByLabel(/^note$/i).fill("AC17 UI swap please");
    await swapDialog.getByRole("button", { name: /^send swap request$/i }).click();
    await expect(swapDialog).toBeHidden();
    await expect(card).toContainText(/swap pending/i);
    const swaps = expectJsonContent(await manager.get("/api/shift-swaps"), 200).swaps as Array<any>;
    const swap = swaps.find(
      (s) =>
        Number(s.requesterShiftId) === Number(owenShift.id) &&
        Number(s.targetShiftId) === Number(tessaShift.id),
    );
    expect(swap?.status).toBe("pending");

    // Target Tessa accepts from incoming swaps section.
    await page.context().clearCookies();
    await signIn(page, "tessa@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const incoming = page.locator('[data-testid="incoming-swaps"]');
    await expect(incoming).toBeVisible();
    const swapCard = incoming.locator(`[data-testid="incoming-swap"][data-swap-id="${swap.id}"]`);
    await expect(swapCard).toBeVisible();
    await expect(swapCard).toContainText(/Owen/i);
    await expect(swapCard).toContainText(/AC17 UI swap please/);
    await swapCard.getByRole("button", { name: /^accept swap$/i }).click();
    const afterAccept = expectJsonContent(await manager.get("/api/shift-swaps"), 200).swaps as Array<any>;
    expect(afterAccept.find((s) => Number(s.id) === Number(swap.id))?.status).toBe("accepted");

    // Conflicting shift blocks manager approval in the review dialog with an in-dialog alert.
    const conflictShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-08-30",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: "AC17 UI conflict",
      status: "published",
    });
    createdShifts.push(conflictShift.id);
    await page.context().clearCookies();
    await signIn(page, "maya@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const reviewItem = page.locator(`[data-testid="review-item"][data-kind="swap"][data-id="${swap.id}"]`);
    await expect(reviewItem).toBeVisible();
    await reviewItem.getByRole("button", { name: /^review$/i }).click();
    const reviewDialog = page.getByRole("dialog", { name: /^review shift swap$/i });
    await expect(reviewDialog).toBeVisible();
    await expect(reviewDialog.locator('[data-testid="requester-slot"]')).toContainText(/Owen/i);
    await expect(reviewDialog.locator('[data-testid="requester-slot"]')).toContainText(/Manager\/Supervisor/i);
    await expect(reviewDialog.locator('[data-testid="requester-slot"]')).toContainText(/Digipark Sydney/i);
    await expect(reviewDialog.locator('[data-testid="target-slot"]')).toContainText(/Tessa/i);
    await expect(reviewDialog.locator('[data-testid="target-slot"]')).toContainText(/Guest Experience/i);
    await expect(reviewDialog.locator('[data-testid="target-slot"]')).toContainText(/Digipark Sydney/i);
    await reviewDialog.getByRole("button", { name: /^approve$/i }).click();
    const alert = reviewDialog.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/overlap|conflict/i);
    await expect(reviewDialog).toBeVisible();
    expect(Number((await manager.get(`/api/shifts/${owenShift.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("owen@kestrel.test"),
    );
    expect(Number((await manager.get(`/api/shifts/${tessaShift.id}`)).json()?.shift.employeeId)).toBe(
      dir.staffId("tessa@kestrel.test"),
    );
    await reviewDialog.getByRole("button", { name: /^close$/i }).click();
    await expect(reviewDialog).toBeHidden();

    // Remove conflict, then review dialog at 390px fits without overflow and closes on Escape.
    await manager.delete(`/api/shifts/${conflictShift.id}`);
    createdShifts.splice(createdShifts.indexOf(conflictShift.id), 1);
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    const mobileReviewItem = page.locator(`[data-testid="review-item"][data-kind="swap"][data-id="${swap.id}"]`);
    await mobileReviewItem.getByRole("button", { name: /^review$/i }).click();
    const mobileDialog = page.getByRole("dialog", { name: /^review shift swap$/i });
    await expect(mobileDialog).toBeVisible();
    await expect(mobileDialog.locator('[data-testid="requester-slot"]')).toBeVisible();
    await expect(mobileDialog.locator('[data-testid="target-slot"]')).toBeVisible();
    await expect(mobileDialog.getByRole("button", { name: /^approve$/i })).toBeVisible();
    await expect(mobileDialog.getByRole("button", { name: /^decline$/i })).toBeVisible();
    await expectNoHorizontalOverflow(page, "mobile swap review dialog");
    await page.keyboard.press("Escape");
    await expect(mobileDialog).toBeHidden();

    // Desktop approval completes the atomic swap.
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoWithQuery(page, "/schedule", { weekStart, locationId: locationKp });
    await page
      .locator(`[data-testid="review-item"][data-kind="swap"][data-id="${swap.id}"]`)
      .getByRole("button", { name: /^review$/i })
      .click();
    const finalDialog = page.getByRole("dialog", { name: /^review shift swap$/i });
    await expect(finalDialog).toBeVisible();
    await finalDialog.getByLabel(/^manager note$/i).fill("Approved swap UI");
    await finalDialog.getByRole("button", { name: /^approve$/i }).click();
    await expect(finalDialog).toBeHidden();
    const swappedOwen = expectJsonContent(await manager.get(`/api/shifts/${owenShift.id}`), 200).shift;
    const swappedTessa = expectJsonContent(await manager.get(`/api/shifts/${tessaShift.id}`), 200).shift;
    expect(Number(swappedOwen.employeeId)).toBe(dir.staffId("tessa@kestrel.test"));
    expect(Number(swappedTessa.employeeId)).toBe(dir.staffId("owen@kestrel.test"));
  } finally {
    await cleanupShifts(manager, createdShifts);
  }
});

test("AC-16/AC-17 regression: unpublishing shifts masks draft details from employee offers/swaps and blocks accept", async ({
  page,
}) => {
  const manager = await managerClient();
  const dir = await loadDirectory(manager);
  const owen = await employeeClient("owen@kestrel.test");
  const tessa = await employeeClient("tessa@kestrel.test");
  const weekStart = "2027-10-04";
  const locationKp = dir.locationId("Digipark Sydney");
  const floorLead = dir.areaId("Manager/Supervisor");
  const guestDesk = dir.areaId("Guest Experience");
  const offerSecret = "AC-SECRET-OFFER-DRAFT-NOTE";
  const swapSecretA = "AC-SECRET-SWAP-DRAFT-NOTE-A";
  const swapSecretB = "AC-SECRET-SWAP-DRAFT-NOTE-B";
  const createdShifts: Array<number | string> = [];
  try {
    const offerShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-10-04",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 30,
      locationId: locationKp,
      areaId: floorLead,
      notes: offerSecret,
      status: "published",
    });
    createdShifts.push(offerShift.id);
    const offerRes = await owen.post("/api/shift-offers", {
      data: {
        shiftId: offerShift.id,
        targetType: "employee",
        targetEmployeeId: dir.staffId("tessa@kestrel.test"),
        note: "AC16 offer after unpublish",
      },
    });
    expect(offerRes.status, offerRes.text).toBe(201);
    const offer = expectJsonContent(offerRes, 201).offer;

    const owenSwapShift = await createShift(manager, dir, "owen@kestrel.test", {
      date: "2027-10-05",
      startTime: "09:00",
      endTime: "17:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: floorLead,
      notes: swapSecretA,
      status: "published",
    });
    createdShifts.push(owenSwapShift.id);
    const tessaSwapShift = await createShift(manager, dir, "tessa@kestrel.test", {
      date: "2027-10-06",
      startTime: "10:00",
      endTime: "14:00",
      breakMinutes: 0,
      locationId: locationKp,
      areaId: guestDesk,
      notes: swapSecretB,
      status: "published",
    });
    createdShifts.push(tessaSwapShift.id);
    const swapRes = await owen.post("/api/shift-swaps", {
      data: {
        requesterShiftId: owenSwapShift.id,
        targetShiftId: tessaSwapShift.id,
        note: "AC17 swap after unpublish",
      },
    });
    expect(swapRes.status, swapRes.text).toBe(201);
    const swap = expectJsonContent(swapRes, 201).swap;

    // Unpublish the offered shift and the swap requester's shift.
    const unpublishOffer = await manager.post(`/api/shifts/${offerShift.id}/unpublish`, { data: {} });
    expect(unpublishOffer.status, unpublishOffer.text).toBe(200);
    const unpublishSwapRequester = await manager.post(`/api/shifts/${owenSwapShift.id}/unpublish`, {
      data: {},
    });
    expect(unpublishSwapRequester.status, unpublishSwapRequester.text).toBe(200);

    const assertOfferMasked = (body: any, viewerLabel: string): void => {
      const row = (body.offers as Array<any>).find((o) => Number(o.id) === Number(offer.id));
      expect(row, `${viewerLabel} must still receive the participant offer row`).toBeTruthy();
      expect(row.shift, `${viewerLabel} must not receive draft shift details`).toBeUndefined();
      expect(row.canAccept, `${viewerLabel} canAccept must be false`).toBe(false);
    };
    const owenOffersRes = await owen.get("/api/shift-offers");
    expect(owenOffersRes.status, owenOffersRes.text).toBe(200);
    const owenOffersBody = expectJsonContent(owenOffersRes, 200);
    expect(JSON.stringify(owenOffersBody)).not.toContain(offerSecret);
    assertOfferMasked(owenOffersBody, "offerer Owen");
    const tessaOffersRes = await tessa.get("/api/shift-offers");
    expect(tessaOffersRes.status, tessaOffersRes.text).toBe(200);
    const tessaOffersBody = expectJsonContent(tessaOffersRes, 200);
    expect(JSON.stringify(tessaOffersBody)).not.toContain(offerSecret);
    assertOfferMasked(tessaOffersBody, "target Tessa");

    const acceptOfferAfter = await tessa.post(`/api/shift-offers/${offer.id}/accept`, { data: {} });
    expectJsonError(acceptOfferAfter, 409);
    const offersAfterAccept = expectJsonContent(await manager.get("/api/shift-offers"), 200)
      .offers as Array<any>;
    expect(offersAfterAccept.find((o) => Number(o.id) === Number(offer.id))?.status).toBe("pending");

    const managerOffer = (
      expectJsonContent(await manager.get("/api/shift-offers"), 200).offers as Array<any>
    ).find((o) => Number(o.id) === Number(offer.id));
    expect(managerOffer?.shift?.status).toBe("draft");
    expect(managerOffer?.shift?.notes).toBe(offerSecret);

    const assertSwapMasked = (
      body: any,
      viewerLabel: string,
      requesterMasked: boolean,
      targetMasked: boolean,
    ): void => {
      const row = (body.swaps as Array<any>).find((s) => Number(s.id) === Number(swap.id));
      expect(row, `${viewerLabel} must still receive the participant swap row`).toBeTruthy();
      if (requesterMasked) {
        expect(row.requesterShift, `${viewerLabel} requesterShift must be omitted`).toBeUndefined();
      } else {
        expect(row.requesterShift?.status).toBe("published");
      }
      if (targetMasked) {
        expect(row.targetShift, `${viewerLabel} targetShift must be omitted`).toBeUndefined();
      } else {
        expect(row.targetShift?.status).toBe("published");
      }
      expect(row.canAccept, `${viewerLabel} canAccept must be false`).toBe(false);
    };

    // Requester shift is draft: only that shift is omitted; target shift stays visible.
    for (const [client, label] of [
      [owen, "swap requester Owen"],
      [tessa, "swap target Tessa"],
    ] as const) {
      const res = await client.get("/api/shift-swaps");
      expect(res.status, res.text).toBe(200);
      const body = expectJsonContent(res, 200);
      expect(JSON.stringify(body)).not.toContain(swapSecretA);
      assertSwapMasked(body, label, true, false);
    }
    const acceptSwapAfter = await tessa.post(`/api/shift-swaps/${swap.id}/accept`, { data: {} });
    expectJsonError(acceptSwapAfter, 409);
    const swapsAfterReject = expectJsonContent(await manager.get("/api/shift-swaps"), 200)
      .swaps as Array<any>;
    expect(swapsAfterReject.find((s) => Number(s.id) === Number(swap.id))?.status).toBe("pending");
    const managerSwap = (
      expectJsonContent(await manager.get("/api/shift-swaps"), 200).swaps as Array<any>
    ).find((s) => Number(s.id) === Number(swap.id));
    expect(managerSwap?.status).toBe("pending");
    expect(managerSwap?.requesterShift?.status).toBe("draft");
    expect(managerSwap?.requesterShift?.notes).toBe(swapSecretA);
    expect(managerSwap?.targetShift?.status).toBe("published");
    expect(managerSwap?.targetShift?.notes).toBe(swapSecretB);

    // Unpublish the target shift too: both draft shift objects must be omitted for employees.
    const unpublishSwapTarget = await manager.post(`/api/shifts/${tessaSwapShift.id}/unpublish`, {
      data: {},
    });
    expect(unpublishSwapTarget.status, unpublishSwapTarget.text).toBe(200);
    for (const [client, label] of [
      [owen, "swap requester Owen"],
      [tessa, "swap target Tessa"],
    ] as const) {
      const res = await client.get("/api/shift-swaps");
      expect(res.status, res.text).toBe(200);
      const body = expectJsonContent(res, 200);
      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain(swapSecretA);
      expect(serialized).not.toContain(swapSecretB);
      assertSwapMasked(body, label, true, true);
    }
    const acceptSwapBothDraft = await tessa.post(`/api/shift-swaps/${swap.id}/accept`, { data: {} });
    expectJsonError(acceptSwapBothDraft, 409);
    const managerSwapBothDraft = (
      expectJsonContent(await manager.get("/api/shift-swaps"), 200).swaps as Array<any>
    ).find((s) => Number(s.id) === Number(swap.id));
    expect(managerSwapBothDraft?.status).toBe("pending");
    expect(managerSwapBothDraft?.requesterShift?.status).toBe("draft");
    expect(managerSwapBothDraft?.requesterShift?.notes).toBe(swapSecretA);
    expect(managerSwapBothDraft?.targetShift?.status).toBe("draft");
    expect(managerSwapBothDraft?.targetShift?.notes).toBe(swapSecretB);

    // Employee UI must not render actionable cards or draft shift details.
    await signIn(page, "tessa@kestrel.test", SEED_PASSWORD);
    await gotoWithQuery(page, "/calendar", { weekStart });
    const incomingOffers = page.locator('[data-testid="incoming-offers"]');
    const incomingSwaps = page.locator('[data-testid="incoming-swaps"]');
    await expect(incomingOffers).toBeVisible();
    await expect(incomingSwaps).toBeVisible();
    await expect(
      incomingOffers.locator(`[data-testid="incoming-offer"][data-offer-id="${offer.id}"]`),
    ).toHaveCount(0);
    await expect(
      incomingSwaps.locator(`[data-testid="incoming-swap"][data-swap-id="${swap.id}"]`),
    ).toHaveCount(0);
    await expect(incomingOffers.getByRole("button", { name: /^accept offer$/i })).toHaveCount(0);
    await expect(incomingSwaps.getByRole("button", { name: /^accept swap$/i })).toHaveCount(0);
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toContain(offerSecret);
    expect(mainText).not.toContain(swapSecretA);
    expect(mainText).not.toContain(swapSecretB);
  } finally {
    await cleanupShifts(manager, createdShifts);
  }
});
