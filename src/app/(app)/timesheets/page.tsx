import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings } from "@/lib/store";
import { EmployeeTimesheetsClient } from "@/components/EmployeeTimesheetsClient";
import { ManagerTimesheetsClient } from "@/components/ManagerTimesheetsClient";

export const metadata = { title: "Timesheets" };

export default async function TimesheetsPage() {
  const user = await requirePageUser();
  const settings = await getBusinessSettings();
  const timezone = settings.timezone || "Australia/Sydney";
  const isManager = user.role === "manager";
  return (
    <div className="hl-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Time tracking</span>
          <h1>Timesheets</h1>
          <p className="hl-subtitle">
            {isManager
              ? "Review, edit and approve team timesheets."
              : "Your weekly hours, scheduled vs actual time and approval status."}
          </p>
        </div>
      </div>
      {isManager ? (
        <ManagerTimesheetsClient timezone={timezone} />
      ) : (
        <EmployeeTimesheetsClient timezone={timezone} />
      )}
    </div>
  );
}
