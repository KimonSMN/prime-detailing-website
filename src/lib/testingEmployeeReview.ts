import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { employeeZone, type EmployeeData } from "./testingEmployeeData";

export function reviewCorrection(employee: EmployeeData, id: string, status: "Approved" | "Rejected"): EmployeeData {
  const request = employee.corrections.find(r => r.id === id && !r.status);
  if (!request) throw new Error("Employee data changed");
  let attendance = employee.attendance;
  if (status === "Approved") {
    const matches = attendance.filter(a => formatInTimeZone(new Date(a.clockIn), employeeZone, "yyyy-MM-dd") === request.date);
    if (matches.length > 1 || matches.some(a => !a.clockOut)) throw new Error("Resolve the active or multiple shifts before approving.");
    const clockIn = zonedTimeToUtc(request.date + "T" + request.clockIn, employeeZone).toISOString();
    const clockOut = zonedTimeToUtc(request.date + "T" + request.clockOut, employeeZone).toISOString();
    if (clockOut <= clockIn) throw new Error("Invalid correction times");
    const entry = { id: matches[0]?.id ?? request.id, clockIn, clockOut };
    attendance = matches.length ? attendance.map(a => a.id === entry.id ? entry : a) : [entry, ...attendance];
  }
  return { ...employee, attendance, corrections: employee.corrections.map(r => r.id === id ? { ...r, status } : r) };
}
