export type OpdSession = { startTime: string; endTime: string };
export type OpdScheduleStatus = "open" | "closed" | "paused" | "unavailable";

type Schedule = {
  workingDays?: number[] | null;
  opdSessions?: OpdSession[] | null;
  timings?: string | null;
  isOpen?: boolean | null;
  isPaused?: boolean | null;
};

const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseTimings(timings: string | null): OpdSession[] | null {
  if (!timings) return null;
  const match = /^\s*([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)\s*$/.exec(timings);
  if (!match) return null;
  return [{ startTime: `${match[1]}:${match[2]}`, endTime: `${match[3]}:${match[4]}` }];
}

export function getOpdScheduleStatus(schedule: Schedule, now: Date = new Date()): OpdScheduleStatus {
  const { isOpen, isPaused } = schedule;
  if (isOpen === false) return "closed";
  if (isOpen === true && isPaused === true) return "paused";

  let { workingDays, opdSessions } = schedule;
  if ((!workingDays?.length || !opdSessions?.length) && schedule.timings) {
    const parsed = parseTimings(schedule.timings);
    if (parsed) {
      workingDays = [1, 2, 3, 4, 5, 6];
      opdSessions = parsed;
    }
  }
  if (!workingDays?.length || !opdSessions?.length) return "unavailable";
  if (workingDays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) return "unavailable";
  if (opdSessions.some((session) =>
    !timePattern.test(session.startTime)
    || !timePattern.test(session.endTime)
    || session.startTime >= session.endTime
  )) return "unavailable";

  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const getPart = (type: string) => parts.find((part) => part.type === type)?.value;
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekday = weekdays.indexOf(getPart("weekday") ?? "");
  const currentTime = `${getPart("hour")}:${getPart("minute")}`;

  if (!workingDays.includes(weekday)) return "closed";
  return opdSessions.some((session) => currentTime >= session.startTime && currentTime < session.endTime)
    ? "open"
    : "closed";
}
