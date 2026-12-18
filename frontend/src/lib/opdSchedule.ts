export type OpdSession = { startTime: string; endTime: string };
export type OpdScheduleStatus = "open" | "closed" | "unavailable";

type Schedule = {
  workingDays?: number[] | null;
  opdSessions?: OpdSession[] | null;
};

const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function getOpdScheduleStatus(schedule: Schedule, now: Date = new Date()): OpdScheduleStatus {
  const { workingDays, opdSessions } = schedule;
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
