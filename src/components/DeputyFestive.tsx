"use client";

import { useDeputyPreferences } from "@/lib/deputy-preferences";

const LIGHT_COLOURS = ["#FF5D73", "#5DA9FF", "#5CE08D", "#FFD447", "#FF8BD8", "#B892FF"];

export function DeputyFestive() {
  const { prefs } = useDeputyPreferences();
  if (!prefs.snow && !prefs.lights) return null;

  return (
    <div className="dep-festive" aria-hidden="true" data-dep-snow={prefs.snow ? "true" : "false"}>
      {prefs.lights ? (
        <div className="dep-fairy-lights" data-testid="deputy-festive-lights">
          {Array.from({ length: 14 }).map((_, index) => (
            <span
              key={index}
              className="dep-fairy-bulb"
              style={{
                backgroundColor: LIGHT_COLOURS[index % LIGHT_COLOURS.length],
                boxShadow: `0 0 10px 2px ${LIGHT_COLOURS[index % LIGHT_COLOURS.length]}`,
              }}
            />
          ))}
        </div>
      ) : null}
      {prefs.snow ? (
        <div className="dep-snowflakes" data-testid="deputy-festive-snow">
          {Array.from({ length: 16 }).map((_, index) => (
            <span
              key={index}
              className="dep-snowflake"
              style={{
                left: `${(index * 37) % 100}%`,
                animationDelay: `${(index % 8) * 0.7}s`,
                animationDuration: `${7 + (index % 5)}s`,
                fontSize: `${10 + (index % 4) * 4}px`,
              }}
            >
              ❄
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
