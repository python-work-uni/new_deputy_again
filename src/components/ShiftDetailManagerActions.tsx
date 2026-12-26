"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShiftDialog } from "./ShiftDialog";
import type {
  ShiftDialogAreaOption,
  ShiftDialogLocationOption,
  ShiftDialogStaffOption,
} from "./ShiftDialog";
import type { ShiftRecord } from "@/lib/rostering-types";

export function ShiftDetailManagerActions({
  shift,
  locations,
  areas,
  staff,
}: {
  shift: ShiftRecord;
  locations: ShiftDialogLocationOption[];
  areas: ShiftDialogAreaOption[];
  staff: ShiftDialogStaffOption[];
}) {
  const router = useRouter();
  const [isMobile, setIsMobile] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  if (!isMobile) return null;

  return (
    <div className="dep-shift-actions">
      <button
        type="button"
        className="dep-btn dep-btn-primary"
        onClick={() => setEditing(true)}
      >
        Edit shift
      </button>
      {editing ? (
        <ShiftDialog
          mode="edit"
          shift={shift}
          defaults={{
            date: shift.date,
            locationId: String(shift.locationId),
            areaId: String(shift.areaId),
          }}
          locations={locations}
          areas={areas}
          staff={staff}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
