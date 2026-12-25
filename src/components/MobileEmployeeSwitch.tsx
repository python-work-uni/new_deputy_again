"use client";

import { useEffect, useState, type ReactNode } from "react";

export function MobileEmployeeSwitch({
  role,
  mobile,
  children,
}: {
  role: "manager" | "employee";
  mobile: ReactNode;
  children: ReactNode;
}) {
  const [useMobile, setUseMobile] = useState(false);

  useEffect(() => {
    if (role !== "employee") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUseMobile(false);
      return;
    }
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setUseMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [role]);

  if (role === "employee" && useMobile) return <>{mobile}</>;
  return <>{children}</>;
}
