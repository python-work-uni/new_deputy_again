import { LeaveClient } from "@/components/LeaveClient";
import { DeputyLeave } from "@/components/DeputyLeave";
import { MobileEmployeeSwitch } from "@/components/MobileEmployeeSwitch";
import { requirePageUser } from "@/lib/auth";

export const metadata = { title: "Leave" };

export default async function LeavePage() {
  const user = await requirePageUser();

  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Time off</span>
          <h1>Leave</h1>
          <p className="hl-subtitle">
            {user.role === "manager"
              ? "Review and decide employee leave requests."
              : "Request leave, track balances and review your history."}
          </p>
        </div>
      </div>
      <MobileEmployeeSwitch
        role={user.role}
        mobile={<DeputyLeave />}
      >
        <LeaveClient role={user.role} />
      </MobileEmployeeSwitch>
    </div>
  );
}
