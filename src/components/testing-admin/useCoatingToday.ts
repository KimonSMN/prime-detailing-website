import { useEffect, useState } from "react";
import { coatingToday } from "@/lib/vehicleCoatings";

export function useCoatingToday() {
  const [today, setToday] = useState(coatingToday);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(coatingToday()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}
