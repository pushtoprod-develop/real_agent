"use client";
import { useEffect, useState } from "react";
import { todayInIndia } from "./dates";

/** Today in India, kept current while the page stays open past midnight. */
export function useToday() {
  const [today, setToday] = useState(() => todayInIndia());
  useEffect(() => {
    const update = () => setToday(todayInIndia());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return today;
}
