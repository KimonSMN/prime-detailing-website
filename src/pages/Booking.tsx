import { useEffect, useLayoutEffect, useMemo, useState, useCallback, useRef } from "react";
import { format } from "date-fns";
import { zonedTimeToUtc } from "date-fns-tz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as DatePicker } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  Droplets,
  Shield,
  Crown,
  Lightbulb,
  Wrench,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSearchParams } from "react-router-dom";
import { isChristmasOfferAvailable, isFullDetail, qualifiesForChristmasOffer } from "@/lib/christmasOffer";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { bookingTimeStatus, overlapsBookingHours, fitsBookingDay, getBookingStartTimes, isExtraStaffPeriod, scheduledAddonMinutes, scheduledServiceMinutes } from "@/lib/bookingDuration";
import { cn } from "@/lib/utils";
import { BookingAvailabilityCache } from "@/lib/bookingAvailabilityCache";
import { isAdminBookingEmail, isBookingEmail } from "@/lib/bookingContact";

// OLD time selection UI
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/* ---------------- helpers (Safari-safe local time) ---------------- */

function localDayRange(yyyyMmDd: string) {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0); // local 00:00
  const end = new Date(y, m - 1, d + 1, 0, 0, 0, 0); // next local 00:00 (exclusive)
  return { start, end };
}

function localDateTime(yyyyMmDd: string, hhmm: string) {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0); // local hh:mm
}

function addWorkingDuration(start: Date, durationMinutes: number) {
  const end = new Date(start);
  let remaining = Math.max(0, durationMinutes);

  if (end.getHours() < 15) {
    const minutesUntilQuietHours = 15 * 60 - (end.getHours() * 60 + end.getMinutes());
    if (remaining <= minutesUntilQuietHours) {
      end.setMinutes(end.getMinutes() + remaining);
      return end;
    }
    remaining -= minutesUntilQuietHours;
    end.setHours(17, 0, 0, 0);
  } else if (end.getHours() < 17) {
    end.setHours(17, 0, 0, 0);
  }

  end.setMinutes(end.getMinutes() + remaining);
  return end;
}

/* ---------------- types & constants ---------------- */

type ServiceRow = {
  id: string;
  name: string;
  base_price: string | number | null;
  duration_min: number | null;
};

type AddonRow = {
  id: string;
  slug: string | null;
  name: string;
  base_price: string | number | null;
  duration_min: number | null;
};

type AvailabilityRow = {
  preferred_at: string; // ISO
  status: "pending" | "confirmed";
  total_minutes: number | null; // aggregated duration from the view
};

type AdminBlockRow = {
  start_at: string; // ISO
  minutes: number;
};

type DayStatus = "normal" | "partial" | "full";


function isMaintenanceService(serviceName?: string) {
  return serviceName?.toLowerCase().includes("maintenance") ?? false;
}

function addBlockedRange(blocked: Set<string>, startISO: string, minutes: number) {
  const s = new Date(startISO);
  const e = addWorkingDuration(s, minutes);

  const iter = new Date(s);
  iter.setMinutes(0, 0, 0);
  blocked.add(format(iter, "HH:mm"));

  while (true) {
    iter.setHours(iter.getHours() + 1);
    if (iter < e) blocked.add(format(iter, "HH:mm"));
    else break;
  }
}

function reservedBookingMinutes(booking: AvailabilityRow) {
  const minutes = Number(booking.total_minutes ?? 0);
  return isExtraStaffPeriod(new Date(booking.preferred_at)) ? minutes : Math.max(1, minutes);
}

function dayKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

function statusFromBlockedCount(blockedCount: number, slotCount: number): DayStatus {
  if (blockedCount >= slotCount) return "full";
  if (blockedCount > slotCount / 2) return "partial";
  return "normal";
}

function isSameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function isValidEmail(value: string) {
  return isBookingEmail(value);
}

/* ============================ Component ============================ */

const Booking = ({ preview = false }: { preview?: boolean }) => {
  const [previewStep, setPreviewStep] = useState(1);
  const [previewSummaryOpen, setPreviewSummaryOpen] = useState(false);
  const previewHeading = useRef<HTMLDivElement>(null);
  const scroll = useSmoothScroll();
  const [searchParams] = useSearchParams();
  const preselectFullDetail = searchParams.get("service") === "full-detail";
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [bookingCompleted, setBookingCompleted] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    name: string;
    date: string;
    time: string;
    serviceName: string;
  } | null>(null);

  const [servicesLoading, setServicesLoading] = useState(true);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [addons, setAddons] = useState<AddonRow[]>([]);
  const [selectedAddonIds, setSelectedAddonIds] = useState<Set<string>>(
    new Set(),
  );

  // --- Protection / Ceramic / Extras grouping by slug ---
  const PROTECTION_SLUGS = [
    "spraySealant",
    "exteriorTrimRestoration",
    "trimCoating",
    "windowCoating",
  ] as const;
  const CERAMIC_SLUG = "ceramicCoating12" as const;
  const EXTRA_SLUGS = ["headlightRestoration", "engineBay"] as const;

  // Static addon details (editable here). Uses inline i18n keys.
  const ADDON_DETAILS: Record<string, { name: string; desc: string }> = {
    spraySealant: {
      name: t("booking.addons.spraySealant.name", "Spray Sealant"),
      desc: t(
        "booking.addons.spraySealant.desc",
        "Lightweight spray sealant — lasts up to 3 months.",
      ),
    },
    trimCoating: {
      name: t("booking.addons.trimCoating.name", "Trim Ceramic Coating"),
      desc: t(
        "booking.addons.trimCoating.desc",
        "Protects and restores exterior trim surfaces.",
      ),
    },
    windowCoating: {
      name: t("booking.addons.windowCoating.name", "Window Ceramic Coating"),
      desc: t(
        "booking.addons.windowCoating.desc",
        "Hydrophobic coating for glass — improves visibility in rain.",
      ),
    },
    fullProtection: {
      name: t("booking.addons.fullProtection.name", "Full Protection Package"),
      desc: t(
        "booking.addons.fullProtection.desc",
        "Includes spray sealant, interior dressing for plastics, interior conditioner for leathers, exterior trim restoration.",
      ),
    },
    exteriorTrimRestoration: {
      name: t(
        "booking.addons.exteriorTrimRestoration.name",
        "Exterior Trim Restoration",
      ),
      desc: t(
        "booking.addons.exteriorTrimRestoration.desc",
        "Restores faded exterior plastic trims and protects them from UV.",
      ),
    },
  };

  // Conceptual slugs included in the Full Protection Package.
  const FULL_PROTECTION_SLUGS = [
    "spraySealant",
    "interiorDressing",
    "interiorConditioner",
    "exteriorTrimRestoration",
  ];

  // Full Protection Package duration in minutes (2 hours)
  const FULL_PROTECTION_DURATION = 120;

  // Longevity mapping for protection items (rendered separately, not inside descriptions)
  const PROTECTION_LONGEVITY: Record<string, string> = {
    liquidWax: t("booking.addons.longevity.items.liquidWax", "1 month"),
    spraySealant: t("booking.addons.longevity.items.spraySealant", "3 months"),
    trimCoating: t("booking.addons.longevity.items.trimCoating", "36 months"),
    windowCoating: t("booking.addons.longevity.items.windowCoating", "18 months"),
    exteriorTrimRestoration: t("booking.addons.longevity.items.exteriorTrimRestoration", "6 months"),
  };

  const [fullProtectionSelected, setFullProtectionSelected] = useState(false);
  const [fullProtectionMissing, setFullProtectionMissing] = useState<string[]>([]);

  // Map rows for fast lookup
  const addonBySlug = useMemo(() => {
    const map = new Map<string, AddonRow>();
    for (const a of addons) if (a.slug) map.set(a.slug, a);
    return map;
  }, [addons]);

  const protectionRows = useMemo(
    () =>
      PROTECTION_SLUGS.map((slug) => addonBySlug.get(slug)).filter(
        Boolean,
      ) as AddonRow[],
    [addonBySlug],
  );

  const ceramicRow = useMemo(
    () => addonBySlug.get(CERAMIC_SLUG) ?? null,
    [addonBySlug],
  );

  const fullProtectionRow = useMemo(
    () => addonBySlug.get("fullProtection") ?? null,
    [addonBySlug],
  );

  const extraRows = useMemo(
    () =>
      EXTRA_SLUGS.map((slug) => addonBySlug.get(slug)).filter(
        Boolean,
      ) as AddonRow[],
    [addonBySlug],
  );

  const selectSingleBySlug = useCallback(
    (slug: string) => {
      const row = addonBySlug.get(slug);
      if (!row) return;

      setSelectedAddonIds((prev) => {
        const next = new Set(prev);

        // enforce exclusivity: protection OR ceramic
        for (const s of PROTECTION_SLUGS) {
          const r = addonBySlug.get(s);
          if (r) next.delete(r.id);
        }
        const ceramic = addonBySlug.get(CERAMIC_SLUG);
        if (ceramic) next.delete(ceramic.id);

        next.add(row.id);
        return next;
      });
    },
    [addonBySlug],
  );

  const onToggleCeramic = useCallback(() => {
    if (!ceramicRow?.id || !ceramicRow.slug) return;

    const isSelected = selectedAddonIds.has(ceramicRow.id);

    if (isSelected) {
      setSelectedAddonIds((prev) => {
        const next = new Set(prev);
        next.delete(ceramicRow.id);
        return next;
      });
      setFormData((p) => ({ ...p, time: "" }));
      return;
    }

    // select ceramic and clear protection highlights (selectSingleBySlug enforces exclusivity)
    selectSingleBySlug(ceramicRow.slug);
    setFormData((p) => ({ ...p, time: "" }));
  }, [ceramicRow, selectedAddonIds, selectSingleBySlug]);

  const toggleFullProtection = useCallback(() => {
    if (!fullProtectionRow?.id) return;

    if (selectedAddonIds.has(fullProtectionRow.id)) {
      // Deselect full protection
      setSelectedAddonIds((prev) => {
        const next = new Set(prev);
        next.delete(fullProtectionRow.id);
        return next;
      });
      setFullProtectionSelected(false);
      setFullProtectionMissing([]);
      setFormData((p) => ({ ...p, time: "" }));
      return;
    }

    // Select Full Protection Package, clear only spray sealant and exterior trim restoration
    setSelectedAddonIds((prev) => {
      const next = new Set(prev);
      // Clear conflicting protections
      const spraySealantRow = addonBySlug.get("spraySealant");
      const exteriorTrimRow = addonBySlug.get("exteriorTrimRestoration");
      if (spraySealantRow?.id) next.delete(spraySealantRow.id);
      if (exteriorTrimRow?.id) next.delete(exteriorTrimRow.id);
      next.add(fullProtectionRow.id);
      return next;
    });

    const protectionMissing: string[] = [];
    for (const s of FULL_PROTECTION_SLUGS) {
      const r = addonBySlug.get(s);
      if (!r) {
        protectionMissing.push(ADDON_DETAILS[s]?.name ?? s);
      }
    }

    setFullProtectionMissing(protectionMissing);
    setFullProtectionSelected(true);
    setFormData((p) => ({ ...p, time: "" }));
  }, [fullProtectionRow, selectedAddonIds, addonBySlug, ADDON_DETAILS]);

  const [isCalOpen, setIsCalOpen] = useState(false);
  const timeTriggerRef = useRef<HTMLButtonElement>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    serviceId: "",
    date: "", // yyyy-MM-dd
    time: "",
    vehicleInfo: "",
    notes: "",
    vehicleName: "",
    vehicleType: "",
  });

  const [dateObj, setDateObj] = useState<Date | undefined>(undefined);
  const [availabilityDate, setAvailabilityDate] = useState("");
  const availabilityRequest = useRef(0);
  const [availabilityCache] = useState(() => new BookingAvailabilityCache());
  const [availabilityError, setAvailabilityError] = useState(false);
  const [unavailableTimes, setUnavailableTimes] = useState<Set<string>>(
    new Set(),
  );
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [dayStatusMap, setDayStatusMap] = useState<Record<string, DayStatus>>(
    {},
  );

  // selected service
  const selectedService = useMemo(
    () => services.find((s) => s.id === formData.serviceId),
    [services, formData.serviceId],
  );

  const isMaintenanceSelected = useMemo(
    () => isMaintenanceService(selectedService?.name),
    [selectedService?.name],
  );

  const availableTimes = getBookingStartTimes(formData.date, isMaintenanceSelected);

  // selected add-ons resolved to objects
  const selectedAddons = useMemo(
    () => addons.filter((a) => selectedAddonIds.has(a.id)),
    [addons, selectedAddonIds],
  );

  const spraySealant = addonBySlug.get("spraySealant");
  const complimentarySealant = Boolean(
    spraySealant && qualifiesForChristmasOffer(selectedService?.name, formData.date),
  );
  const previewComplimentarySealant = !formData.date &&
    isFullDetail(selectedService?.name) && isChristmasOfferAvailable();
  const getSelectedMinutes = useCallback((date: string) => {
    const extraStaff = isExtraStaffPeriod(date);
    const serviceMinutes = scheduledServiceMinutes(Number(selectedService?.duration_min ?? 0) || 0, extraStaff);
    const includeSealant = spraySealant &&
      qualifiesForChristmasOffer(selectedService?.name, date) &&
      !selectedAddons.some((addon) => addon.slug === "spraySealant" || addon.slug === "fullProtection");
    const addonMinutes = selectedAddons.reduce(
      (sum, addon) => sum + scheduledAddonMinutes(Number(addon.duration_min ?? 0) || 0, extraStaff, addon.slug),
      0,
    );
    const sealantMinutes = includeSealant
      ? scheduledAddonMinutes(Number(spraySealant.duration_min ?? 0) || 0, extraStaff, spraySealant.slug)
      : 0;
    return serviceMinutes + addonMinutes + sealantMinutes;
  }, [selectedService, selectedAddons, spraySealant]);

  const totalSelectedMinutes = getSelectedMinutes(formData.date);
  const totalHoldMinutes = totalSelectedMinutes;

  // --- price helpers ---
  const servicePrice = useMemo(
    () => Number(selectedService?.base_price ?? 0) || 0,
    [selectedService],
  );

  const addonsTotalPrice = useMemo(
    () =>
      selectedAddons
        .filter((a) => fullProtectionRow?.id !== a.id && !(complimentarySealant && a.slug === "spraySealant"))
        .reduce(
          (sum, a) => sum + (Number(a.base_price ?? 0) || 0),
          0,
        ),
    [selectedAddons, fullProtectionRow, complimentarySealant],
  );

  const fullProtectionPrice = useMemo(
    () =>
      fullProtectionRow && selectedAddonIds.has(fullProtectionRow.id)
        ? Number(fullProtectionRow.base_price ?? 0) || 0
        : 0,
    [fullProtectionRow, selectedAddonIds],
  );

  const totalSelectedPrice = servicePrice + addonsTotalPrice + fullProtectionPrice;

  // localized date label
  const fmtDate = (d?: Date) =>
    d
      ? new Intl.DateTimeFormat(i18n.language, {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(d)
      : "";

  // local today for disabling past days
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const loadCalendarMonthStatus = useCallback(async (monthDate: Date) => {
    const previousMonthStart = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() - 1,
      1,
      0,
      0,
      0,
      0,
    );
    const nextNextMonthStart = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() + 2,
      1,
      0,
      0,
      0,
      0,
    );

    let busyDays: Record<string, string[]>;
    try {
      busyDays = await availabilityCache.load(format(previousMonthStart, "yyyy-MM-dd"), format(nextNextMonthStart, "yyyy-MM-dd"));
    } catch (error) {
      console.warn("Calendar availability load failed:", error);
      return;
    }
    const blockedByDay = new Map(Object.entries(busyDays).map(([day, hours]) => [day, new Set(hours)]));

    const nextStatusMap: Record<string, DayStatus> = {};
    for (const [yyyyMmDd, blocked] of blockedByDay.entries()) {
      const selectedMinutes = getSelectedMinutes(yyyyMmDd);
      const startTimes = getBookingStartTimes(yyyyMmDd, isMaintenanceSelected);
      if (selectedMinutes <= 0) {
        const blockedStarts = startTimes.filter((time) => blocked.has(time)).length;
        nextStatusMap[yyyyMmDd] = statusFromBlockedCount(blockedStarts, startTimes.length);
        continue;
      }

      let candidateCount = 0;
      let blockedCandidateCount = 0;
      for (const time of startTimes) {
        const start = localDateTime(yyyyMmDd, time);
        const end = addWorkingDuration(start, selectedMinutes);
        if (
          end.getDate() !== start.getDate() ||
          end.getHours() > 20 ||
          (end.getHours() === 20 && end.getMinutes() > 0)
        ) {
          continue;
        }

        candidateCount += 1;

        const iter = new Date(start);
        iter.setMinutes(0, 0, 0);
        let overlaps = false;
        while (iter < end) {
          if (blocked.has(format(iter, "HH:mm"))) {
            overlaps = true;
            break;
          }
          iter.setHours(iter.getHours() + 1);
        }
        if (overlaps) blockedCandidateCount += 1;
      }

      if (candidateCount === 0 || blockedCandidateCount >= candidateCount) {
        nextStatusMap[yyyyMmDd] = "full";
      } else if (blockedCandidateCount === 0) {
        nextStatusMap[yyyyMmDd] = "normal";
      } else {
        nextStatusMap[yyyyMmDd] = "partial";
      }
    }

    setDayStatusMap(nextStatusMap);
  }, [availabilityCache, isMaintenanceSelected, getSelectedMinutes]);

  useEffect(() => {
    void loadCalendarMonthStatus(calendarMonth);
  }, [calendarMonth, loadCalendarMonthStatus]);

  /* ---------------- load services (WITH duration_min) ---------------- */
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("service")
        .select("id,name,base_price,duration_min")
        .eq("active", true)
        .order("name");

      setServicesLoading(false);
      if (error) {
        toast({
          title: t("booking.toast.servicesFailTitle", "Couldn’t load services"),
          description: error.message,
          variant: "destructive",
        });
      } else {
        setServices(data ?? []);
        const fullDetail = preselectFullDetail ? data?.find((service) => isFullDetail(service.name)) : undefined;
        if (fullDetail) {
          setFormData((previous) => previous.serviceId ? previous : { ...previous, serviceId: fullDetail.id });
        }
      }
    })();
  }, [toast, t, preselectFullDetail]);

  /* ---------------- load addons (WITH duration_min) ---------------- */
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("addon")
        .select("id,slug,name,base_price,duration_min")
        .eq("active", true)
        .order("name");

      if (error) {
        toast({
          title: t("booking.toast.addonsFailTitle", "Couldn’t load add-ons"),
          description: error.message,
          variant: "destructive",
        });
      } else {
        setAddons(data ?? []);
      }
    })();
  }, [toast, t]);

  /* ---------------- availability loader (reusable) ---------------- */
  const loadAvailabilityForDate = useCallback(
    async (yyyyMmDd: string) => {
      if (!yyyyMmDd) {
        availabilityRequest.current++;
        setAvailabilityDate("");
        setUnavailableTimes(new Set());
        return;
      }

      const request = ++availabilityRequest.current;
      const cached = availabilityCache.getDay(yyyyMmDd);
      setAvailabilityError(false);
      if (cached !== undefined) {
        setUnavailableTimes(new Set(cached));
        setAvailabilityDate(yyyyMmDd);
      } else {
        setAvailabilityDate("");
      }
      const { end } = localDayRange(yyyyMmDd);
      try {
        const days = await availabilityCache.load(yyyyMmDd, format(end, "yyyy-MM-dd"));
        if (request !== availabilityRequest.current) return;
        const blocked = new Set(days[yyyyMmDd] ?? []);
        setUnavailableTimes(blocked);
        setAvailabilityDate(yyyyMmDd);
        setFormData((previous) => previous.date === yyyyMmDd && blocked.has(previous.time)
          ? { ...previous, time: "" } : previous);
      } catch (error) {
        if (request !== availabilityRequest.current) return;
        setUnavailableTimes(new Set());
        setAvailabilityDate("");
        setAvailabilityError(true);
        toast({ title: t("booking.toast.availabilityFailTitle", "Couldn’t load availability"),
          description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
      }
    },
    [availabilityCache, toast, t],
  );

  /* ---------------- availability (load when date changes) ---------------- */
  useLayoutEffect(() => {
    if (!formData.date) {
      availabilityRequest.current++;
      setAvailabilityError(false);
      setAvailabilityDate("");
      setUnavailableTimes(new Set());
      return;
    }
    loadAvailabilityForDate(formData.date);
  }, [formData.date, loadAvailabilityForDate]);

  /* ---------------- overlap check for the current selection ---------------- */
  const wouldOverlap = (startTimeHHmm: string) => {
    if (!formData.date || availabilityDate !== formData.date) return true;
    return overlapsBookingHours(startTimeHHmm, totalHoldMinutes, unavailableTimes);
  };

  const isSelectableTime = useCallback(
    (startTimeHHmm: string) => {
      if (!formData.date || availabilityDate !== formData.date) return false;
      if (!availableTimes.includes(startTimeHHmm)) return false;

      return fitsBookingDay(startTimeHHmm, totalHoldMinutes);
    },
    [availableTimes, availabilityDate, formData.date, totalHoldMinutes],
  );

  const estimatedCompletionTime = useMemo(() => {
    if (!formData.date || !formData.time || totalSelectedMinutes <= 0) return "";
    return format(
        addWorkingDuration(
          localDateTime(formData.date, formData.time),
          totalSelectedMinutes,
        ),
      "HH:mm",
    );
  }, [formData.date, formData.time, totalSelectedMinutes]);

  const onPickProtection = useCallback(
    (slug: string) => {
      const row = addonBySlug.get(slug);
      if (!row) return;

      setSelectedAddonIds((prev) => {
        const next = new Set(prev);
        if (next.has(row.id)) {
          next.delete(row.id);
        } else {
          // when selecting a protection, ensure ceramic is cleared
          const ceramic = addonBySlug.get(CERAMIC_SLUG);
          if (ceramic) next.delete(ceramic.id);
          // Clear full protection only when selecting spray sealant or exterior trim restoration
          if ((slug === "spraySealant" || slug === "exteriorTrimRestoration") && fullProtectionRow?.id) {
            next.delete(fullProtectionRow.id);
          }
          next.add(row.id);
        }
        return next;
      });

      setFullProtectionSelected(false);
      setFullProtectionMissing([]);
      setFormData((p) => ({ ...p, time: "" }));
    },
    [addonBySlug, fullProtectionRow, selectSingleBySlug],
  );

  /* ---------------- submit ---------------- */
  const handleSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault?.();

    const { name, email, phone, serviceId, date, time } = formData;
    const isAdminBooking = isAdminBookingEmail(email);
    const hasValidEmail = isAdminBooking || isValidEmail(email);

    if (!name || !email || !phone || !serviceId || !date || !time) {
      toast({
        title: t("booking.toast.missing.title"),
        description: t("booking.toast.missing.desc"),
        variant: "destructive",
      });
      return;
    }

    if (!hasValidEmail) {
      toast({
        title: t("booking.toast.emailInvalid.title", "Invalid email"),
        description: t(
          "booking.toast.emailInvalid.desc",
          "Enter a valid email address, or type admin if you are booking as the admin.",
        ),
        variant: "destructive",
      });
      return;
    }

    const preferred_at = zonedTimeToUtc(date + "T" + time + ":00", "Europe/Athens");

    if (localDateTime(date, time).getDay() === 0) {
      toast({
        title: t("booking.toast.sunday.title"),
        description: t("booking.toast.sunday.desc"),
        variant: "destructive",
      });
      return;
    }
    if (preferred_at < new Date()) {
      toast({
        title: t("booking.toast.past.title"),
        description: t("booking.toast.past.desc"),
        variant: "destructive",
      });
      return;
    }
    if (!isSelectableTime(time)) {
      toast({
        title: t("booking.toast.unavailable.title"),
        description: t(
          "booking.toast.unavailable.descFull",
          "The selected start time is outside the booking hours for this service.",
        ),
        variant: "destructive",
      });
      return;
    }
    if (wouldOverlap(time)) {
      toast({
        title: t("booking.toast.unavailable.title"),
        description: t(
          "booking.toast.unavailable.descFull",
          "The selected start time overlaps with another booking.",
        ),
        variant: "destructive",
      });
      return;
    }

    if (preview) {
      setConfirmedBooking({ name, date, time, serviceName: selectedService?.name ?? "" });
      setBookingCompleted(true);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          adminBooking: isAdminBooking,
          vehicleInfo:
            formData.vehicleInfo ||
            formData.vehicleName ||
            (formData.vehicleType ? formData.vehicleType : null) ||
            null,
          notes: formData.notes || null,
          preferred_at: preferred_at.toISOString(),
          serviceId,
          addonIds: Array.from(selectedAddonIds),
        }),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || "Booking failed");
      }

      availabilityCache.invalidate();
      await loadAvailabilityForDate(date);
      if (dateObj) {
        await loadCalendarMonthStatus(dateObj);
      }

      setConfirmedBooking({
        name,
        date,
        time,
        serviceName: selectedService?.name ?? "",
      });
      setBookingCompleted(true);

      toast({ title: t("booking.toast.ok.title") });

      setFormData((p) => ({
        ...p,
        name: "",
        email: "",
        phone: "",
        serviceId: "",
        time: "",
        vehicleInfo: "",
        notes: "",
        vehicleName: "",
        vehicleType: "",
      }));
      setSelectedAddonIds(new Set());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("booking.toast.fail.desc");
      toast({
        title: t("booking.toast.fail.title"),
        description: message,
        variant: "destructive",
      });
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  /* ============================ UI ============================ */

  const pillBase =
    "rounded-2xl border p-5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/30";
  const pillIdle = "border-border hover:border-secondary-hover/40 bg-card";
  const pillActive =
    "border-secondary bg-secondary/10 ring-1 ring-secondary/40";

  const formatEuro = (val: string | number | null) =>
    (() => {
      const n = Number(val ?? 0) || 0;
      // For English, show amount then euro sign (e.g. "100€").
      if (i18n.language?.startsWith("en")) {
        return `${new Intl.NumberFormat(i18n.language, {
          maximumFractionDigits: 0,
        }).format(n)} €`;
      }
      return new Intl.NumberFormat(i18n.language, {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      }).format(n);
    })();

  const fmtHours = (minutes: number | null) => {
    const m = Math.max(0, Number(minutes ?? 0) || 0);
    if (!m) return "";
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (h <= 0) return `${m} ${t("booking.minutes", "min")}`;
    if (r === 0) return `${h}${t("booking.hoursShort", "h")}`;
    return `${h}${t("booking.hoursShort", "h")} ${r}${t(
      "booking.minutesShort",
      "m",
    )}`;
  };

  const sortedServices = useMemo(() => {
  return services
    .filter((s) => {
      const name = s.name.toLowerCase();
      // Excludes "Enhancement" and "Correction" in both English and Greek
      return (
        !name.includes("enhancement") &&
        !name.includes("correction") &&
        !name.includes("βελτίωση") &&
        !name.includes("ολική") &&
        !name.includes("διόρθωση")
      );
    })
    .sort(
      (a, b) =>
        (Number(a.base_price ?? 0) || 0) - (Number(b.base_price ?? 0) || 0),
    );
}, [services]);

  const step1Done = !!formData.serviceId;
  const step2Done = step1Done;
  const step3Done = !!formData.date && !!formData.time;
  const step4Done = step3Done;
  const step5Done = step4Done && !!formData.vehicleName.trim();

  const canSubmit =
    !!formData.name &&
    !!formData.email &&
    (isAdminBookingEmail(formData.email) || isValidEmail(formData.email)) &&
    !!formData.phone &&
    !!formData.serviceId &&
    !!formData.date &&
    !!formData.time;

  const greek = i18n.language?.startsWith("el");
  const latestStep = step5Done ? 5 : step3Done ? 4 : step1Done ? 3 : 1;
  const currentStep = Math.min(previewStep, latestStep);
  const stepNames = greek
    ? ["Υπηρεσία", "Πρόσθετα", "Ραντεβού", "Όχημα", "Επικοινωνία"]
    : ["Service", "Add-ons", "Date & time", "Vehicle", "Contact"];
  function openPreviewStep(next: number) {
    setPreviewStep(next);
    requestAnimationFrame(() => {
      previewHeading.current?.focus({ preventScroll: true });
      if (scroll?.current) scroll.current.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
    });
  }

  const totalMinutes = totalSelectedMinutes;
  const totalPrice = totalSelectedPrice;

  const StepHeader = ({
    num,
    title,
    done,
    hint,
  }: {
    num: number;
    title: string;
    done: boolean;
    hint?: string;
  }) => preview ? (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {hint && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  ) : (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "mt-0.5 h-8 w-8 rounded-full border flex items-center justify-center text-sm",
            done
              ? "border-secondary/60 bg-secondary/10 text-secondary"
              : "border-border text-muted-foreground",
          )}
        >
          {done ? <Check className="h-4 w-4" /> : num}
        </div>
        <div>
          <div className="font-semibold">{title}</div>
          {hint ? (
            <div className="text-sm text-muted-foreground mt-1">{hint}</div>
          ) : null}
        </div>
      </div>
    </div>
  );

  const arrangementPriceLabel = t(
    "booking.ui.protection.ceramic.priceUponArrangement",
    i18n.language?.startsWith("el")
      ? "Τιμή κατόπιν συνεννοήσεως"
      : "Price upon arrangement",
  );

  if (bookingCompleted) {
  return (
    <section className="flex min-h-screen items-center justify-center bg-secondary/20 px-4 py-10">
      <div className="w-full max-w-2xl">
        <div className="rounded-2xl border bg-card p-8 md:p-10 text-center shadow-sm">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-secondary/20 text-secondary">
            <Check className="h-8 w-8" />
          </div>

          <h1 className="text-3xl font-semibold tracking-tight">
            {preview ? (greek ? "Η δοκιμή ολοκληρώθηκε" : "Preview complete") : t("afterBooking.title", "Appointment booked")}
          </h1>

          <p className="mt-3 text-muted-foreground">
            {preview ? (greek ? "Δεν υποβλήθηκε αίτημα κράτησης." : "No booking request was submitted.") : t(
              "afterBooking.subtitle",
              "Your booking request has been submitted successfully.",
            )}
          </p>

          {confirmedBooking && (
            <div className="mt-8 rounded-xl border p-5 text-left">
              <div className="flex items-center justify-between gap-4 border-b py-3">
                <span className="text-sm text-muted-foreground">
                  {t("afterBooking.fields.name", "Name")}
                </span>
                <span className="font-medium">{confirmedBooking.name}</span>
              </div>

              <div className="flex items-center justify-between gap-4 border-b py-3">
                <span className="text-sm text-muted-foreground">
                  {t("afterBooking.fields.service", "Service")}
                </span>
                <span className="font-medium">
                  {confirmedBooking.serviceName || "—"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 border-b py-3">
                <span className="text-sm text-muted-foreground">
                  {t("afterBooking.fields.date", "Date")}
                </span>
                <span className="font-medium">{confirmedBooking.date}</span>
              </div>

              <div className="flex items-center justify-between gap-4 py-3">
                <span className="text-sm text-muted-foreground">
                  {t("afterBooking.fields.time", "Time")}
                </span>
                <span className="font-medium">{confirmedBooking.time}</span>
              </div>
            </div>
          )}

          <Button
            className="mt-8 w-full bg-secondary text-black hover:bg-secondary-hover"
            onClick={() => {
              setConfirmedBooking(null);
              setBookingCompleted(false);
              if (preview) setPreviewStep(1);
            }}
          >
            {preview ? (greek ? "Επιστροφή στην αρχή" : "Back to the start") : t("afterBooking.bookAnother", "Book another appointment")}
          </Button>
        </div>
      </div>
    </section>
  );
}

  return (
    <section className="min-h-screen bg-secondary/20">
      <div className={preview
        ? "mx-auto max-w-6xl px-3 py-5 min-[375px]:px-4 sm:px-6 sm:py-12"
        : "max-w-6xl mx-auto px-4 py-20 grid lg:grid-cols-[1fr_360px] gap-12"}>
        {preview && (
          <header className="mb-4 sm:mb-8">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
              {greek ? "Κλείστε το ραντεβού σας" : "Book your detail"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {greek ? "Δοκιμαστική σελίδα. Δεν γίνεται κράτηση." : "Preview only. No appointment will be booked."}
            </p>
            <nav aria-label={greek ? "Βήματα κράτησης" : "Booking steps"} className="mt-4 sm:mt-6">
              <p className="mb-1 text-xs font-medium text-muted-foreground sm:hidden">
                {greek ? "Βήμα" : "Step"} {currentStep}/{stepNames.length} · {stepNames[currentStep - 1]}
              </p>
              <ol className="grid grid-cols-5 gap-1 border-b border-border sm:gap-3">
                {stepNames.map((name, index) => {
                  const number = index + 1;
                  return <li key={name}>
                    <button type="button" aria-current={number === currentStep ? "step" : undefined}
                      aria-label={name}
                      disabled={number > latestStep} onClick={() => openPreviewStep(number)}
                      className={cn("flex min-h-11 w-full items-center justify-center gap-2 border-b-2 px-1 text-sm leading-tight sm:justify-start sm:pb-3 sm:text-left",
                        number === currentStep ? "border-secondary font-semibold text-foreground" : "border-transparent text-muted-foreground disabled:opacity-55")}>
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border", number === currentStep && "border-secondary bg-secondary/15 text-secondary")}>{number}</span>
                      <span className="hidden sm:inline">{name}</span>
                    </button>
                  </li>;
                })}
              </ol>
            </nav>
          </header>
        )}
        <div className={preview ? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start" : "contents"}>
        {/* MAIN FLOW */}
        <div className={preview ? "min-w-0 scroll-mt-20 rounded-2xl border bg-card p-3.5 outline-none sm:p-7" : "space-y-14"} ref={preview ? previewHeading : undefined} tabIndex={preview ? -1 : undefined}>
          {/* STEP 1 */}
          {(!preview || currentStep === 1) && <div className="space-y-6">
            <StepHeader
              num={1}
              title={t("booking.steps.package.title")}
              done={step1Done}
              hint={t("booking.steps.package.hint")}
            />

            <div className="grid md:grid-cols-2 gap-4" aria-busy={preview && servicesLoading || undefined}>
              {preview && servicesLoading && [0, 1, 2, 3].map((key) => (
                <Skeleton key={key} aria-hidden="true" className="h-[88px] rounded-2xl bg-secondary/10 motion-reduce:animate-none" />
              ))}
              {sortedServices.map((s) => {
                const active = s.id === formData.serviceId;
                const isPriceOnArrangementService =
                  /paint\s*correction|διορθωση\s*βαφη|διόρθωση\s*βαφή|διόρθωσης\s*βαφής/i.test(
                    s.name,
                  );
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setFormData((p) => ({
                        ...p,
                        serviceId: s.id,
                        time: "",
                      }));
                    }}
                    className={cn(pillBase, active ? pillActive : pillIdle)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-lg">{s.name}</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          {isPriceOnArrangementService
                            ? arrangementPriceLabel
                            : `${t("booking.meta.from")} ${formatEuro(s.base_price)}`}
                          {fmtHours(s.duration_min) && ` · ${t("booking.meta.approx")} ${fmtHours(s.duration_min)}`}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>}

          {/* STEP 2 */}
          {step1Done && (!preview || currentStep === 2) && (
            <div className="space-y-6">
              <StepHeader
                num={2}
                title={t("booking.steps.addons.title")}
                done={step2Done}
                hint={t("booking.steps.addons.hint")}
              />

              {/* Protection */}
              <div className="space-y-3">
                <div className="font-semibold">
                  {t("booking.ui.protection.title", "Protection")}
                </div>

                {/* Wax / Sealant (single pick) */}
                {protectionRows.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-3">
                      {protectionRows.map((a) => {
                      const included = a.slug === "spraySealant" &&
                        (complimentarySealant || previewComplimentarySealant);
                      const active = included || selectedAddonIds.has(a.id);
                      const Icon =
                        a.slug === "liquidWax"
                          ? Droplets
                          : a.slug === "spraySealant"
                            ? Shield
                            : a.slug === "exteriorTrimRestoration"
                              ? Shield
                            : Sparkles;

                      return (
                        <button
                          key={a.id}
                          type="button"
                          disabled={included}
                          aria-pressed={active}
                          onClick={() => a.slug && onPickProtection(a.slug)}
                          className={cn(
                            "rounded-2xl border p-4 text-left transition hover:border-secondary-hover/40",
                            active
                              ? "border-secondary bg-secondary/10 ring-1 ring-secondary/40"
                              : "border-border",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 font-semibold">
                                <Icon className="h-4 w-4 text-secondary" />
                                {ADDON_DETAILS[a.slug ?? ""]?.name ?? a.name}
                              </div>
                              {!included && (
                                <div className="mt-1 text-sm text-muted-foreground">
                                  {formatEuro(a.base_price)}
                                  {!["spraySealant", "exteriorTrimRestoration"].includes(a.slug ?? "") && fmtHours(a.duration_min) &&
                                    ` · ${fmtHours(a.duration_min)}`}
                                </div>
                              )}
                              {ADDON_DETAILS[a.slug ?? ""]?.desc && (
                                <div className="text-xs text-muted-foreground mt-1">
                                  {ADDON_DETAILS[a.slug ?? ""]?.desc}
                                </div>
                              )}
                              {/* Longevity badge (separate from description) */}
                              {a.slug && PROTECTION_LONGEVITY[a.slug] && (
                                <div className="text-xs text-secondary font-medium mt-2">
                                  {t("booking.addons.longevity.title", "Longevity")}:{" "}
                                  {PROTECTION_LONGEVITY[a.slug]}
                                </div>
                              )}
                            </div>
                            <span
                              aria-hidden="true"
                              className={cn(
                                "mt-0.5 grid size-4 shrink-0 place-items-center rounded-sm border border-secondary",
                                active && "bg-secondary text-black",
                              )}
                            >
                              {active && <Check className="size-3" />}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add-ons / Extras (multi select) */}
              <div className="space-y-3 pt-4">
                <div className="font-semibold">
                  {t("booking.ui.extras.title", "Add-ons")}
                </div>

                {/* Full Protection Package (custom option) */}
                {fullProtectionRow && (
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleFullProtection()}
                      className={cn(
                        "w-full rounded-2xl border p-4 text-left transition hover:border-secondary-hover/40 mb-3",
                        fullProtectionRow.id && selectedAddonIds.has(fullProtectionRow.id)
                          ? "border-secondary bg-secondary/10 ring-1 ring-secondary/40"
                          : "border-border",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 font-semibold">
                            <Crown className="h-4 w-4 text-secondary" />
                            {fullProtectionRow.name}
                          </div>
                          <div className="text-sm text-muted-foreground mt-1">
                            {formatEuro(fullProtectionRow.base_price)}
                            {fmtHours(fullProtectionRow.duration_min) && ` · ${fmtHours(fullProtectionRow.duration_min)}`}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {ADDON_DETAILS.fullProtection?.desc}
                          </div>
                        </div>
                        <div className="pt-0.5">
                          <Checkbox checked={fullProtectionRow.id ? selectedAddonIds.has(fullProtectionRow.id) : false} />
                        </div>
                      </div>
                    </button>
                  </div>
                )}

                {extraRows.length === 0 ? (
                  <div className="rounded-2xl border p-5 text-sm text-muted-foreground">
                    {t("booking.addons.empty", "No extras available.")}
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {extraRows.map((a) => {
                      const checked = selectedAddonIds.has(a.id);
                      const Icon =
                        a.slug === "engineBay"
                          ? Wrench
                          : a.slug === "headlightRestoration"
                            ? Lightbulb
                            : Sparkles;

                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setSelectedAddonIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(a.id)) next.delete(a.id);
                              else {
                                // Clear full protection when selecting any extra
                                if (fullProtectionRow?.id) next.delete(fullProtectionRow.id);
                                next.add(a.id);
                              }
                              return next;
                            });
                            setFullProtectionSelected(false);
                            setFullProtectionMissing([]);
                            setFormData((p) => ({ ...p, time: "" }));
                          }}
                          className={cn(
                            "rounded-2xl border p-4 text-left transition hover:border-secondary-hover/40",
                            checked
                              ? "border-secondary bg-secondary/10 ring-1 ring-secondary/40 "
                              : "border-border",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 font-semibold">
                                <Icon className="h-4 w-4 text-secondary" />
                                {ADDON_DETAILS[a.slug ?? ""]?.name ?? a.name}
                              </div>
                              <div className="text-sm text-muted-foreground mt-1">
                                {formatEuro(a.base_price)}
                                {!["spraySealant", "exteriorTrimRestoration"].includes(a.slug ?? "") && fmtHours(a.duration_min) &&
                                  ` · ${fmtHours(a.duration_min)}`}
                              </div>
                              {ADDON_DETAILS[a.slug ?? ""]?.desc && (
                                <div className="text-xs text-muted-foreground mt-1">
                                  {ADDON_DETAILS[a.slug ?? ""]?.desc}
                                </div>
                              )}
                            </div>
                            <div className="pt-0.5">
                              <Checkbox checked={checked} />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step1Done && step2Done && (!preview || currentStep === 3) && (
            <div className="space-y-6">
              <StepHeader
                num={3}
                title={t("booking.steps.datetime.title")}
                done={step3Done}
                hint={t("booking.steps.datetime.hint")}
              />

              <div className="grid md:grid-cols-2 gap-4">
                <div className="md:col-span-2 rounded-2xl border border-secondary/30 bg-secondary/5 p-4 text-sm">
                  <div className="font-semibold text-secondary">
                    {t("booking.hours.title", "Working Hours")}
                  </div>
                  <div className="mt-1 font-medium">08:00–20:00</div>
                  <div className="mt-2 text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {t("booking.hours.quietTitle", "Quiet Hours")} 15:00–17:00.
                    </span>{" "}
                    {t(
                      "booking.hours.quietDescription",
                      "Noisy detailing equipment is not operated during quiet hours. Your vehicle may remain with us and work will continue afterwards.",
                    )}
                  </div>
                </div>

                {/* Date */}
                <div className="space-y-2">
                  <Popover open={isCalOpen} onOpenChange={setIsCalOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="justify-start w-full bg-background border-border hover:text-white hover:border-secondary"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-secondary" />
                        {dateObj ? (
                          fmtDate(dateObj)
                        ) : (
                          <span>{t("booking.ph.pickDate")}</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="w-auto p-0 bg-popover border-border bg-background"
                      align="start"
                    >
                      <DatePicker
                        month={calendarMonth}
                        onMonthChange={(month) => setCalendarMonth(month)}
                        classNames={{
                          cell:
                            "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-transparent [&:has([aria-selected])]:bg-transparent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
                          day_selected:
                            "bg-transparent text-current hover:bg-transparent hover:text-current focus:bg-transparent focus:text-current",
                          day_outside:
                            "day-outside text-muted-foreground opacity-50 aria-selected:bg-transparent aria-selected:text-muted-foreground aria-selected:opacity-50",
                        }}
                        mode="single"
                        selected={dateObj}
                        onSelect={(d) => {
                          if (!d) return;
                          setDateObj(d);
                          setCalendarMonth(d);
                          setFormData((p) => ({
                            ...p,
                            date: format(d, "yyyy-MM-dd"),
                            time: "",
                          }));
                          setIsCalOpen(false);
                        }}
                        disabled={(d) => {
                          const status = dayStatusMap[dayKey(d)];
                          return d.getDay() === 0 || d < today || status === "full";
                        }}
                        modifiers={{
                          selectedDay: (d) =>
                            dateObj ? dayKey(d) === dayKey(dateObj) : false,
                          pastDay: (d) => d < today,
                          availableDay: (d) => {
                            const status = dayStatusMap[dayKey(d)];
                            return d.getDay() !== 0 && d >= today && status !== "partial" && status !== "full";
                          },
                          partiallyBooked: (d) => {
                            const status = dayStatusMap[dayKey(d)];
                            return status === "partial" && isSameMonth(d, calendarMonth);
                          },
                          partiallyBookedOutside: (d) => {
                            const status = dayStatusMap[dayKey(d)];
                            return status === "partial" && !isSameMonth(d, calendarMonth);
                          },
                          fullyBooked: (d) => {
                            const status = dayStatusMap[dayKey(d)];
                            return status === "full" && isSameMonth(d, calendarMonth);
                          },
                          fullyBookedOutside: (d) => {
                            const status = dayStatusMap[dayKey(d)];
                            return status === "full" && !isSameMonth(d, calendarMonth);
                          },
                        }}
                        modifiersClassNames={{
                          selectedDay:
                            "!border-2 !border-blue-400 !rounded-md",
                          pastDay:
                            "!bg-transparent !text-muted-foreground/50 !opacity-50 hover:!bg-transparent hover:!text-muted-foreground/50",
                          availableDay:
                            "!bg-green-600 !text-white hover:!bg-green-600 hover:!text-white",
                          partiallyBooked:
                            "!bg-amber-500 !text-white hover:!bg-amber-500 hover:!text-white",
                          partiallyBookedOutside:
                            "!bg-amber-500 !text-white !opacity-60 hover:!bg-amber-500 hover:!text-white",
                          fullyBooked:
                            "!bg-red-600 !text-white !opacity-100 hover:!bg-red-600 hover:!text-white",
                          fullyBookedOutside:
                            "!bg-red-600 !text-white !opacity-60 hover:!bg-red-600 hover:!text-white",
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>

                  {totalMinutes > 0 && (
                    <div className="text-sm text-muted-foreground">
                      {t("booking.meta.estimatedDuration")}{" "}
                      <span className="text-secondary font-medium">{fmtHours(totalMinutes)}</span>
                    </div>
                  )}
                </div>

                {/* Time */}
                <div className="space-y-2 ">
                  <Select
                    onOpenChange={(open) => {
                      const trigger = timeTriggerRef.current;
                      if (!open || !trigger) return;
                      // Leave room above the trigger for the menu before it opens.
                      const menuHeight = Math.min(416, window.innerHeight * 0.45);
                      if (trigger.getBoundingClientRect().top < menuHeight + 12) {
                        trigger.scrollIntoView({ block: "center", behavior: "instant" });
                      }
                    }}
                    value={formData.time}
                    onValueChange={(v) => {
                      if (!isSelectableTime(v) || wouldOverlap(v)) {
                        toast({
                          title: t("booking.toast.unavailable.title"),
                          description: t(
                            "booking.toast.unavailable.descFull",
                            "The selected start time overlaps with another booking.",
                          ),
                          variant: "destructive",
                        });
                        return;
                      }
                      setFormData((p) => ({ ...p, time: v }));
                    }}
                    disabled={!formData.date || availabilityDate !== formData.date}
                  >
                    <SelectTrigger ref={timeTriggerRef} className="bg-background border-border hover:border-secondary">
                      <SelectValue
                        placeholder={
                          !formData.date
                            ? t("booking.ph.pickDateFirst")
                            : availabilityDate !== formData.date
                              ? t("booking.checkingAvailability", "Checking availability…")
                              : t("booking.ph.selectTime")
                        }
                      >
                        {formData.time || undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent
                      side="top"
                      sideOffset={4}
                      avoidCollisions={false}
                      className="!animate-none max-h-none bg-background border-border [&_[data-radix-select-viewport]]:h-auto [&_[data-radix-select-viewport]]:max-h-[min(26rem,45dvh)]"
                    >
                      {availableTimes.map((tm) => {
                        const status = bookingTimeStatus(tm, totalHoldMinutes, unavailableTimes);
                        const disabled = availabilityDate !== formData.date || status !== "available";
                        return (
                          <SelectItem
                            key={tm}
                            value={tm}
                            disabled={disabled}
                            className={cn("py-1", disabled && "opacity-50")}
                          >
                            {tm}
                            {disabled && availabilityDate === formData.date &&
                              ` — ${status === "booked"
                                ? t("booking.booked", "booked")
                                : t("booking.notEnoughRoom", "no time available")}`}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  {availabilityError && formData.date && (
                    <button type="button" className="text-sm text-secondary underline"
                      onClick={() => void loadAvailabilityForDate(formData.date)}>
                      {t("booking.retryAvailability", "Retry availability")}
                    </button>
                  )}
                  {estimatedCompletionTime && (
                    <div className="text-sm text-muted-foreground">
                      {t("booking.meta.estimatedCompletion", "Estimated completion:")} {" "}
                      <span className="font-medium text-secondary">
                        {estimatedCompletionTime}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step4Done && (!preview || currentStep === 4) && (
            <div className="space-y-6">
              <StepHeader
                num={4}
                title={t("booking.steps.vehicleDetails.title")}
                done={step5Done}
                hint={t("booking.steps.vehicleDetails.hint")}
              />

              <div className="space-y-3">
                {preview && <label htmlFor="preview-vehicle" className="block text-sm font-medium">
                  {greek ? "Μάρκα και μοντέλο" : "Make and model"}
                </label>}
                <Input
                  id={preview ? "preview-vehicle" : undefined}
                  placeholder={preview ? (greek ? "π.χ. VW Golf" : "e.g. VW Golf") : t("booking.ph.vehicleName")}
                  value={formData.vehicleName}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      vehicleName: e.target.value,
                      vehicleInfo: e.target.value,
                    }))
                  }
                  className={cn("border-secondary/20 focus-visible:ring-secondary/30", preview && "min-h-11 text-base")}
                />
                <Textarea
                  placeholder={preview ? (greek ? "Σημειώσεις (προαιρετικό)" : "Notes (optional)") : t("booking.ph.notes")}
                  aria-label={preview ? (greek ? "Σημειώσεις (προαιρετικό)" : "Notes (optional)") : undefined}
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, notes: e.target.value }))
                  }
                  className={cn("border-secondary/20 focus-visible:ring-secondary/30", preview ? "min-h-20 text-base sm:min-h-[110px]" : "min-h-[110px]")}
                />
              </div>
            </div>
          )}

          {/* STEP 5 */}
          {step5Done && (!preview || currentStep === 5) && (
            <div className="space-y-6">
              <StepHeader
                num={5}
                title={t("booking.steps.contact.title")}
                done={canSubmit}
                hint={t("booking.steps.contact.hint")}
              />

              <div className="space-y-3">
                <Input
                  placeholder={t("booking.ph.fullName")}
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, name: e.target.value }))
                  }
                  className={cn("border-secondary/20 focus-visible:ring-secondary/30", preview && "min-h-11 text-base")}
                />
                <Input
                  placeholder={t("booking.ph.phone")}
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, phone: e.target.value }))
                  }
                  className={cn("border-secondary/20 focus-visible:ring-secondary/30", preview && "min-h-11 text-base")}
                />
                <Input
                  placeholder={t("booking.ph.email")}
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, email: e.target.value }))
                  }
                  className={cn("border-secondary/20 focus-visible:ring-secondary/30", preview && "min-h-11 text-base")}
                />

                <Button
                  size="lg"
                  className={cn(
                    "w-full",
                    "bg-secondary text-black hover:bg-secondary-hover",
                    !canSubmit && "opacity-60",
                  )}
                  disabled={loading || !canSubmit}
                  onClick={(e) => void handleSubmit(e)}
                >
                  {preview ? (greek ? "Ολοκλήρωση δοκιμής" : "Finish preview") : loading
                    ? t("booking.btn.submitting")
                    : t("booking.btn.submit")}
                </Button>

                {!canSubmit && (
                  <p className="text-xs text-muted-foreground">
                    {t("booking.validation.completeSteps")}
                  </p>
                )}
              </div>
            </div>
          )}
          {preview && currentStep < 5 && (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              {currentStep > 1 ? <Button type="button" variant="outline" className="min-h-11" onClick={() => openPreviewStep(currentStep - 1)}>
                {greek ? "Πίσω" : "Back"}
              </Button> : <span />}
              <Button type="button" disabled={currentStep === 3 ? !step3Done : currentStep === 4 ? !step5Done : !step1Done}
                onClick={() => openPreviewStep(currentStep + 1)}
                className="min-h-11 bg-secondary text-black hover:bg-secondary-hover">
                {greek ? "Συνέχεια" : currentStep === 2 && selectedAddonIds.size === 0 ? "Skip add-ons" : "Continue"}
              </Button>
            </div>
          )}
        </div>

        {/* SUMMARY */}
        {selectedService && (
          <aside className={cn("h-fit rounded-2xl border bg-card overflow-hidden", preview ? "lg:sticky lg:top-24" : "sticky top-24")}>
            {preview && (
              <button type="button" aria-expanded={previewSummaryOpen} aria-controls="preview-summary-details"
                className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-sm lg:hidden"
                onClick={() => setPreviewSummaryOpen((open) => !open)}>
                <span className="font-semibold">{t("booking.summary.title")}</span>
                <span className="ml-auto font-medium text-secondary">{formatEuro(totalPrice)}</span>
                <ChevronDown size={16} aria-hidden="true" className={cn(previewSummaryOpen && "rotate-180")} />
              </button>
            )}
            <div id={preview ? "preview-summary-details" : undefined}
              className={preview ? cn("lg:block", !previewSummaryOpen && "hidden") : "contents"}>
            <div className={preview ? "border-b p-4 lg:p-6" : "p-6 border-b"}>
              <div className={cn("items-center justify-between gap-3", preview ? "hidden lg:flex" : "flex")}>
                <h3 className="font-semibold">{t("booking.summary.title")}</h3>
                <div className="text-xs px-2 py-1 rounded-full border border-secondary/40 text-secondary">
                  {formatEuro(totalPrice)}
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">
                    {t("booking.summary.package")}
                  </span>
                  <span className="font-medium text-right">
                    {selectedService.name}
                  </span>
                </div>

                {totalMinutes > 0 && (
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-muted-foreground">{t("booking.summary.duration")}</span>
                    <span className="font-medium">{fmtHours(totalMinutes)}</span>
                  </div>
                )}

                {(selectedAddons.length > 0 || complimentarySealant) && (
                  <div className="pt-2">
                    <div className="text-muted-foreground mb-2">
                      {t("booking.summary.addons")}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {fullProtectionRow && selectedAddonIds.has(fullProtectionRow.id) ? (
                        <span className="text-xs rounded-full border border-secondary/30 bg-secondary/5 px-2 py-1">
                          {fullProtectionRow.name}
                        </span>
                      ) : (
                        (complimentarySealant && spraySealant && !selectedAddonIds.has(spraySealant.id)
                          ? [...selectedAddons, spraySealant]
                          : selectedAddons
                        ).map((a) => (
                          <span
                            key={a.id}
                            className="text-xs rounded-full border border-secondary/30 bg-secondary/5 px-2 py-1"
                          >
                            {a.name}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={cn("space-y-3 text-sm", preview ? "p-4 lg:p-6" : "p-6")}>
              <div className="flex items-start justify-between gap-3">
                <span className="text-muted-foreground">
                  {t("booking.summary.dateTime")}
                </span>
                <span className="font-medium text-right">
                  {formData.date ? formData.date : "—"}
                  {formData.time ? ` · ${formData.time}` : ""}
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <span className="text-muted-foreground">
                  {t("booking.summary.vehicle")}
                </span>
                <span className="font-medium text-right">
                  {formData.vehicleType
                    ? t(`booking.vehicleTypes.${formData.vehicleType}`)
                    : "—"}
                  {formData.vehicleName ? ` · ${formData.vehicleName}` : ""}
                </span>
              </div>

              {!preview && formData.notes && (
                <div className="pt-2">
                  <div className="text-muted-foreground mb-1">
                    {t("booking.summary.notes")}
                  </div>
                  <div className="rounded-xl border p-3 text-muted-foreground">
                    {formData.notes}
                  </div>
                </div>
              )}

              {!preview && <div className="pt-2">
                <div className="text-muted-foreground mb-1">
                  {t("booking.summary.contact")}
                </div>
                <div className="rounded-xl border p-3">
                  <div className="font-medium">{formData.name || "—"}</div>
                  <div className="text-muted-foreground">
                    {formData.phone || "—"}
                  </div>
                  <div className="text-muted-foreground">
                    {formData.email || "—"}
                  </div>
                </div>
              </div>}
            </div>
            </div>
          </aside>
        )}
        </div>
      </div>
    </section>
  );
};

export default Booking;
