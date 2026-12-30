export interface DefaultWeekTemplateSlot {
  areaName: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  activeDaysBits: string;
}

/** The six pinned Phase 15 Default Week Template slots, in deterministic order. */
export const DEFAULT_WEEK_TEMPLATE_SLOTS: readonly DefaultWeekTemplateSlot[] = [
  {
    areaName: "Manager/Supervisor",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    activeDaysBits: "1111100",
  },
  {
    areaName: "Retail",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    activeDaysBits: "1111111",
  },
  {
    areaName: "Birthday Party",
    startTime: "10:00",
    endTime: "16:00",
    breakMinutes: 0,
    activeDaysBits: "0000111",
  },
  {
    areaName: "Reception and 7D Cinema",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    activeDaysBits: "1111111",
  },
  {
    areaName: "Guest Experience",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    activeDaysBits: "1111111",
  },
  {
    areaName: "7D",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    activeDaysBits: "1111111",
  },
];
