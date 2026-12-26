"use client";

import { useEffect, useState } from "react";
import { ClockCard } from "./ClockCard";
import { EmployeeClockCard } from "./EmployeeClockCard";

export function ManagerHomeClock({ timezone }: { timezone: string }) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isMobile ? (
    <EmployeeClockCard timezone={timezone} />
  ) : (
    <ClockCard timezone={timezone} />
  );
}
