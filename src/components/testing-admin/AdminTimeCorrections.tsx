import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { dateKey, makeId } from "@/lib/testingAdminData";
import { loadEmployeeData, saveEmployeeData, type CorrectionRequest, type EmployeeData } from "@/lib/testingEmployeeData";
import { panel, primary, secondary } from "./AdminUI";

export function AdminTimeCorrections(props: { employee?: EmployeeData; setEmployee?: React.Dispatch<React.SetStateAction<EmployeeData>> }) {
  const [local, setLocal] = useState(loadEmployeeData);
  const employee = props.employee ?? local;
  const setEmployee = props.setEmployee ?? setLocal;
  useEffect(() => { if (!props.employee) saveEmployeeData(local); }, [local, props.employee]);
  const pending = employee.corrections.filter((request) => !request.status);
  function review(request: CorrectionRequest, status: "Approved" | "Rejected") {
    setEmployee((current) => {
      let attendance = current.attendance;
      if (status === "Approved") {
        const entry = {
          id: makeId(),
          clockIn: new Date(request.date + "T" + request.clockIn + ":00").toISOString(),
          clockOut: new Date(request.date + "T" + request.clockOut + ":00").toISOString(),
        };
        const index = attendance.findIndex((a) => dateKey(new Date(a.clockIn)) === request.date);
        attendance = index < 0 ? [entry, ...attendance] : attendance.map((a, i) => i === index ? { ...entry, id: a.id } : a);
      }
      return { ...current, attendance, corrections: current.corrections.map((r) => r.id === request.id ? { ...r, status } : r) };
    });
  }
  if (!pending.length) return null;
  return <section className={panel + " mt-6 p-5"}>
    <h2 className="font-semibold">Employee time corrections</h2>
    {pending.map((request) => <div key={request.id} className="mt-4 border-t border-[#333] pt-4">
      <p className="text-sm">Haris · {format(parseISO(request.date), "dd MMM yyyy")} · {request.clockIn}–{request.clockOut}</p>
      <p className="mt-1 text-sm text-[#aaa]">{request.reason}</p>
      <div className="mt-3 flex gap-2">
        <button className={primary} onClick={() => review(request, "Approved")}>Approve</button>
        <button className={secondary} onClick={() => review(request, "Rejected")}>Reject</button>
      </div>
    </div>)}
  </section>;
}
