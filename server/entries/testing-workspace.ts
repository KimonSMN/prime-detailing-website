import type { VercelRequest, VercelResponse } from "@vercel/node";
import { z } from "zod";
import { changeDayBlock, listDayBlocks } from "../testingDayBlocks";
import { randomUUID } from "node:crypto";
import { formatInTimeZone } from "date-fns-tz";
import type { EmployeeData, EmployeeProfile } from "../../src/lib/testingEmployeeData";
import { reviewCorrection } from "../../src/lib/testingEmployeeReview";
import { defaultEmployeeProfile, skillOptions } from "../../src/lib/testingEmployeeData";
import { createEmployeeSchema, employeeAccount, listEmployees, profileUpdateSchema, readEmployee,
  saveAttendance, saveEmployeeMeta, saveProfile } from "../testingEmployees";
import { hasClientBookingContact, isOwnerEmail } from "../../src/lib/bookingContact";
import { phoneKey } from "../../src/lib/clientContact";
import { notifyBooking } from "../testingNotifications";
import { serverSupabase, workspaceIdentity } from "../testingWorkspaceAuth";
import { employeeProjection, employeeSchema, normalizeChanges, readLegacyBookings, readWorkspace, validateEmployeeUpdate } from "../testingWorkspace";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST"].includes(req.method ?? "")) return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "A workspace account is required." });
    const db = serverSupabase();
    const self = identity.role === "employee" ? {
      id: identity.id, email: identity.email,
      app_metadata: identity.legacyHaris ? { employee_name: "Haris" } : {},
      user_metadata: { full_name: identity.name },
    } : null;
    const selfRecord = self ? await readEmployee(db, self) : null;
    if (selfRecord?.profile.status === "Inactive") return res.status(403).json({ error: "Your employee workspace is inactive. Contact the owner." });
    if (req.method === "GET") {
      if (req.query.view === "employees") {
        if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
        return res.status(200).json({ employees: await listEmployees(db) });
      }
      if (req.query.view === "day-blocks") {
        if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
        return res.status(200).json({ dates: await listDayBlocks(db) });
      }
      if (req.query.view === "legacy-bookings") {
        if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
        return res.status(200).json({ bookings: await readLegacyBookings(db) });
      }
      const snapshot = await readWorkspace(db);
      return res.status(200).json({ ...snapshot, ...(selfRecord ?? {}), data: identity.role === "admin" ? snapshot.data : employeeProjection(snapshot.data, identity.role === "employee" && identity.legacyHaris ? "Haris" : selfRecord?.profile.name), role: identity.role });
    }
    if (req.body?.employeeManagement !== undefined) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const action = req.body.employeeManagement;
      if (action?.action === "create") {
        const input = createEmployeeSchema.parse(action);
        const { data, error } = await db.auth.admin.createUser({ email: input.email, password: input.password,
          email_confirm: true, app_metadata: { workspace_role: "employee" }, user_metadata: { full_name: input.name } });
        if (error || !data.user) return res.status(400).json({ error: "Could not create the employee account. Check whether the email is already in use." });
        const profile = { ...defaultEmployeeProfile(data.user.id, input.name, data.user.email ?? ""), title: input.title };
        await saveEmployeeMeta(db, "profile:" + data.user.id, null, profile);
        return res.status(200).json({ ok: true });
      }
      if (action?.action === "profile") {
        const parsed = z.object({ id: z.string().uuid(), previous: z.unknown(), profile: profileUpdateSchema }).parse(action);
        const account = await employeeAccount(db, parsed.id);
        const profile = { ...parsed.profile, id: account.id, email: account.email ?? "" };
        await saveProfile(db, account, parsed.previous as EmployeeProfile, profile);
      } else if (action?.action === "correction") {
        const parsed = z.object({ id: z.string().uuid(), requestId: z.string().min(1).max(100), status: z.enum(["Approved", "Rejected"]) }).parse(action);
        const account = await employeeAccount(db, parsed.id);
        const record = await readEmployee(db, account);
        await saveAttendance(db, account, record.employee, reviewCorrection(record.employee, parsed.requestId, parsed.status));
      } else return res.status(400).json({ error: "Invalid employee action." });
      return res.status(200).json({ ok: true });
    }
    if (req.body?.skillRequest !== undefined) {
      if (!self || !selfRecord) return res.status(403).json({ error: "Employee access required." });
      const skill = z.enum(skillOptions as [string, ...string[]]).parse(req.body.skillRequest);
      const profile = selfRecord.profile;
      if (profile.skills.includes(skill) || profile.skillRequests.includes(skill))
        return res.status(409).json({ error: "This skill is already approved or awaiting review." });
      await saveProfile(db, self, profile, { ...profile, skillRequests: [...profile.skillRequests, skill] });
      return res.status(200).json({ ok: true });
    }
    if (req.body?.coating !== undefined) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
      const id = z.string().uuid();
      if (req.body.coating?.action === "set_next_due") {
        const parsed = z.object({ coating: z.object({ action: z.literal("set_next_due"), id, date }) }).strict().safeParse(req.body);
        if (!parsed.success) return res.status(400).json({ error: "Invalid maintenance date." });
        const { error } = await db.rpc("testing_set_coating_next_due", { p_id: parsed.data.coating.id, p_due_on: parsed.data.coating.date });
        if (error?.message.includes("Coating not found")) return res.status(409).json({ error: "Coating changed. Refresh and try again." });
        if (error?.message.includes("Invalid maintenance date") || error?.code === "22007" || error?.code === "22008")
          return res.status(400).json({ error: "Choose a maintenance date within the coating’s lifetime." });
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }
      if (["skip_maintenance", "undo_maintenance_skip"].includes(req.body.coating?.action)) {
        const parsed = z.object({ coating: z.object({ action: z.enum(["skip_maintenance", "undo_maintenance_skip"]), id, date }) }).strict().safeParse(req.body);
        if (!parsed.success) return res.status(400).json({ error: "Invalid maintenance suggestion." });
        const action = parsed.data.coating;
        const { error } = await db.rpc("testing_change_coating_maintenance_skip", { p_id: action.id,
          p_action: action.action === "skip_maintenance" ? "skip" : "undo", p_due_on: action.date });
        if (error?.message.includes("Coating not found") || error?.message.includes("Maintenance suggestion changed"))
          return res.status(409).json({ error: "The maintenance suggestion changed. Refresh and try again." });
        if (error) throw error;
        return res.status(200).json({ ok: true });
      }
      const coating = z.discriminatedUnion("action", [
        z.object({ action: z.enum(["create", "update"]), id, clientId: id, vehicleId: z.string().min(1).max(100),
          coatingType: z.string().trim().min(1).max(100), appliedOn: date, notes: z.string().max(5000),
          productName: z.string().trim().min(1).max(100).nullable().optional(),
          longevityMinMonths: z.number().int().min(1).max(1200).nullable().optional(),
          longevityMaxMonths: z.number().int().min(1).max(1200).nullable().optional() }),
        z.object({ action: z.literal("delete"), id }),
        z.object({ action: z.enum(["contacted", "maintained"]), id, date }),
      ]);
      const parsed = z.object({ coating }).strict().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid coating details." });
      const { error } = await db.rpc("testing_change_vehicle_coating", { p_action: parsed.data.coating });
      if (error?.message.includes("Coating not found")) return res.status(409).json({ error: "Coating changed. Refresh and try again." });
      if (error?.message.includes("Invalid coating") || error?.code === "22007" || error?.code === "22008")
        return res.status(400).json({ error: "Check the coating details and dates." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (req.body?.coatingPreset !== undefined) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const preset = z.discriminatedUnion("action", [
        z.object({ action: z.literal("save"), id: z.string().uuid(), name: z.string().trim().min(1).max(100),
          longevityMonths: z.number().int().min(1).max(1200) }),
        z.object({ action: z.literal("delete"), id: z.string().uuid() }),
      ]);
      const parsed = z.object({ coatingPreset: preset }).strict().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Enter a name and a valid longevity in months." });
      const p = parsed.data.coatingPreset;
      const { error } = p.action === "delete"
        ? await db.from("testing_coating_presets").delete().eq("id", p.id)
        : await db.from("testing_coating_presets").upsert({ id: p.id, name: p.name, longevity_months: p.longevityMonths, updated_at: new Date().toISOString() });
      if (error?.code === "23505") return res.status(409).json({ error: "A preset with this name already exists." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (req.body?.dayBlock !== undefined) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const parsed = z.object({ dayBlock: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), blocked: z.boolean() }) }).strict().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid date block." });
      try { await changeDayBlock(db, parsed.data.dayBlock.date, parsed.data.dayBlock.blocked); }
      catch (e) { if (e instanceof Error && e.message === "Invalid date.") return res.status(400).json({ error: e.message }); throw e; }
      return res.status(200).json({ dates: await listDayBlocks(db) });
    }
    const body = z.object({ changes: z.unknown().optional(), employee: employeeSchema.optional(), previousEmployee: employeeSchema.optional(),
      mergeClients: z.object({ target: z.string().uuid(), sources: z.array(z.string().uuid()).min(1).max(99)
        .refine(ids => new Set(ids).size === ids.length), name: z.string().trim().min(1).max(200),
        email: z.union([z.string().trim().email().max(320), z.literal("")]), phone: z.string().max(100) }).optional(),
      deleteVehicle: z.object({ clientId: z.string().uuid(), vehicleId: z.string().min(1).max(100) }).optional(),
      mergeVehicles: z.object({ clientId: z.string().uuid(), vehicleIds: z.array(z.string().min(1).max(100)).min(2).max(100),
        name: z.string().trim().min(1).max(200) }).optional(),
      review: z.object({ action: z.enum(["merge", "dismiss", "resolve_import", "keep_import_separate"]), source: z.string().uuid(), target: z.string().uuid() }).optional(),
      clientArchive: z.object({ action: z.enum(["restore", "restore_all", "promote_reentry"]), id: z.string().uuid().optional() }).optional(),
      deleteCompleted: z.string().uuid().optional(),
      visibility: z.object({ action: z.enum(["restore", "restore_all"]), id: z.string().uuid().optional() }).optional(),
      quickEntry: z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(200), vehicle: z.string().trim().min(1).max(200),
        phone: z.string().trim().max(100), email: z.union([z.string().email().max(320), z.literal("")]),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), price: z.number().finite().nonnegative(), tip: z.number().finite().nonnegative(),
        service: z.string().trim().max(200), serviceId: z.string().uuid().optional(), reentry: z.boolean().optional() }).optional() }).parse(req.body);
    if ([body.review, body.visibility, body.quickEntry, body.clientArchive, body.deleteCompleted, body.mergeClients, body.mergeVehicles, body.deleteVehicle, body.changes, body.employee].filter((v) => v !== undefined).length !== 1)
      return res.status(400).json({ error: "Provide one update." });
    if (body.mergeClients) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const { target, sources, name, email, phone } = body.mergeClients;
      if (isOwnerEmail(email) || (!email && !phoneKey(phone)))
        return res.status(400).json({ error: "Choose a client email or phone. The owner email cannot be used." });
      const { error } = await db.rpc("testing_merge_clients_selected", {
        p_target: target, p_sources: sources, p_name: name, p_email: email, p_phone: phoneKey(phone),
      });
      if (error?.message.includes("Contact belongs to another client"))
        return res.status(409).json({ error: "That contact belongs to another client. Include that profile or choose different details." });
      if (error?.message.includes("Client selection changed"))
        return res.status(409).json({ error: "The selected clients changed. Refresh and try again." });
      if (error?.message.includes("Invalid merge details"))
        return res.status(400).json({ error: "Check the name, email and phone before merging." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.deleteVehicle) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const { clientId, vehicleId } = body.deleteVehicle;
      const { error } = await db.rpc("testing_delete_client_vehicle", { p_client_id: clientId, p_vehicle_id: vehicleId });
      if (error?.message.includes("Vehicle not found")) return res.status(409).json({ error: "Vehicle changed. Refresh and try again." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.mergeVehicles) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const { clientId, vehicleIds, name } = body.mergeVehicles;
      const { error } = await db.rpc("testing_merge_client_vehicles", { p_client_id: clientId, p_vehicle_ids: vehicleIds, p_name: name });
      if (error?.message.includes("Vehicle selection changed")) return res.status(409).json({ error: "Vehicles changed. Refresh and try again." });
      if (error?.message.includes("Combined vehicle details are too long")) return res.status(400).json({ error: "Combined vehicle notes are too long. Shorten them before merging." });
      if (error?.message.includes("Invalid vehicle selection") || error?.message.includes("Client not found") || error?.message.includes("Client was deleted"))
        return res.status(400).json({ error: "Invalid client or vehicle selection." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.clientArchive || body.deleteCompleted) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.clientArchive?.action === "restore" && !body.clientArchive.id) return res.status(400).json({ error: "Client ID required." });
      if (body.deleteCompleted) {
        const { data: removed, error } = await db.rpc("testing_delete_unlinked_completed", { p_id: body.deleteCompleted });
        if (error) throw error;
        if (removed) return res.status(200).json({ ok: true });
      }
      const { error } = body.clientArchive?.action === "promote_reentry"
        ? await db.rpc("testing_promote_reentry_clients")
        : body.clientArchive
          ? await db.rpc("testing_client_archive", { p_action: body.clientArchive.action, p_id: body.clientArchive.id ?? null })
          : await db.rpc("testing_delete_completed_booking", { p_id: body.deleteCompleted });
      if (error?.message.includes("Re-entry contact conflict") || error?.code === "23505")
        return res.status(409).json({ error: "Some re-entry contacts still match existing clients. Resolve those records before activating the group." });
      if (error?.message.includes("no longer completed")) return res.status(409).json({ error: "This booking is no longer completed. Refresh and try again." });
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (body.visibility || body.quickEntry) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.visibility) {
        if (body.visibility.action === "restore" && !body.visibility.id) return res.status(400).json({ error: "Booking ID required." });
        const { error } = await db.rpc("testing_booking_visibility", { p_action: body.visibility.action, p_id: body.visibility.id ?? null });
        if (error) throw error;
      } else if (body.quickEntry) {
        const v = body.quickEntry;
        if (v.date > formatInTimeZone(new Date(), "Europe/Athens", "yyyy-MM-dd")) return res.status(400).json({ error: "Completed dates cannot be in the future." });
        const hasContact = !!v.email.trim() || /\d/.test(v.phone);
        let existingByName = false;
        if (!hasContact) {
          const { data: match, error: nameError } = await db.rpc("testing_find_client_by_name", { p_name: v.name });
          if (nameError) throw nameError;
          existingByName = !!match;
        }
        const linked = hasContact || existingByName;
        const clientId = linked ? randomUUID() : "";
        const booking = (await normalizeChanges([{ kind: "booking", op: "create", id: v.id, value: {
          id: v.id, clientId, clientName: linked ? undefined : v.name, serviceId: v.serviceId, service: v.service || "Unspecified service", addons: [], date: v.date, time: "12:00",
          price: v.price, tip: v.tip, duration: "Not recorded", status: "Completed", receipt: false, notes: "", suppressEmail: true, dateOnly: true, vehicleName: v.vehicle,
        } }], db))[0];
        const { error } = linked
          ? await db.rpc("testing_log_completed_booking", { p_client: { id: clientId, name: v.name, email: v.email, phone: v.phone,
            vehicle: v.vehicle, vehicleId: randomUUID() }, p_booking: booking.value })
          : await db.rpc("testing_workspace_apply_with_unlinked", { p_changes: [booking] });
        if (error?.message.includes("Conflicting client contacts")) return res.status(409).json({ error: "The phone and email match different clients. Check the contact details before saving." });
        if (error) throw error;
      }
      return res.status(200).json({ ok: true });
    }
    if (body.review) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      if (body.changes !== undefined || body.employee !== undefined) return res.status(400).json({ error: "Provide one update." });
      const { action, source, target } = body.review;
      const { error } = action === "keep_import_separate"
        ? await db.rpc("testing_keep_import_separate", { p_source: source })
        : await db.rpc("testing_review_client", { p_action: action, p_source: source, p_target: target });
      if (error) return res.status(409).json({ error: "This client review is no longer available. Refresh and try again." });
      return res.status(200).json({ ok: true });
    }
    if ((body.changes !== undefined) === (body.employee !== undefined)) return res.status(400).json({ error: "Provide one update." });
    if (body.changes !== undefined) {
      if (identity.role !== "admin") return res.status(403).json({ error: "Admin access required." });
      const changes = await normalizeChanges(body.changes, db);
      for (const change of changes) {
        if (change.kind !== "booking" || change.op !== "create") continue;
        const booking = change.value as { status?: string; clientId?: string | null };
        if (booking.status === "Completed") continue;
        const clientChange = changes.find(c => c.kind === "client" && c.id === booking.clientId && c.op !== "delete");
        let contact = clientChange?.value as { email?: string | null; phone?: string } | undefined;
        if (!contact && booking.clientId) {
          const { data, error } = await db.from("customer").select("email,phone").eq("id", booking.clientId).maybeSingle();
          if (error) throw error;
          contact = data ?? undefined;
        }
        if (!contact || !hasClientBookingContact(contact.email, contact.phone))
          return res.status(400).json({ error: "Enter a client phone number or email." });
      }
      const recipients = new Map<string, string>();
      for (const change of Array.isArray(body.changes) ? body.changes : []) {
        if (change?.kind !== "booking" || change?.op !== "create" || !change?.value?.notificationEmail) continue;
        const address = z.string().email().max(320).safeParse(change.value.notificationEmail);
        if (!address.success) return res.status(400).json({ error: "Invalid notification email." });
        recipients.set(change.id, address.data.trim().toLowerCase());
      }
      const { error } = await db.rpc("testing_apply_visit_coatings", { p_changes: changes });
      if (error) throw error;
      const created = changes.filter((c) => c.kind === "booking" && c.op === "create" &&
        (c.value as { status?: string }).status !== "Completed");
      if (created.length) {
        let data;
        try { data = (await readWorkspace(db)).data; }
        catch { return res.status(200).json({ ok: true, emailSent: false }); }
        let emailSent = true;
        for (const change of created) {
          const booking = data.bookings.find((b) => b.id === change.id);
          const client = data.clients.find((c) => c.id === booking?.clientId);
          if (!booking || !client) { emailSent = false; continue; }
          try {
            const sent = await notifyBooking({ id: booking.id, name: client.name, email: recipients.get(booking.id) ?? client.email, phone: client.phone,
              vehicle: booking.vehicleName ?? client.vehicle, notes: booking.notes, date: booking.date, time: booking.time,
              service: booking.service, confirmed: booking.status === "Confirmed", price: booking.price,
              durationMinutes: booking.estimatedMinutes, addons: booking.addonDetails?.map((a) => a.name) ?? [],
              suppressClient: !!(change.value as { suppressEmail?: boolean }).suppressEmail });
            emailSent = emailSent && sent;
          } catch { emailSent = false; }
        }
        return res.status(200).json({ ok: true, emailSent });
      }
    } else if (body.employee) {
      if (!body.previousEmployee) return res.status(400).json({ error: "Previous attendance data is required." });
      const previous = body.previousEmployee as EmployeeData;
      if (identity.role === "employee" && !validateEmployeeUpdate(previous, body.employee as EmployeeData))
        return res.status(403).json({ error: "This attendance change is not allowed." });
      if (self) {
        const next = body.employee as EmployeeData;
        const prior = new Map(previous.attendance.map(a => [a.id, a]));
        const stamp = new Date().toISOString();
        const attendance = next.attendance.map(a => !prior.has(a.id) ? { ...a, clockIn: stamp } :
          !prior.get(a.id)?.clockOut && a.clockOut ? { ...a, clockOut: stamp } : a);
        await saveAttendance(db, self, previous, { ...next, attendance });
      } else {
        const { error } = await db.rpc("testing_workspace_save_employee", { p_previous: previous, p_next: body.employee });
        if (error) throw error;
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
    if (message.includes("Catalog item is used")) return res.status(409).json({ error: "This item is used by bookings. Disable it instead." });
    if (message.includes("Vehicle has coating records")) return res.status(409).json({ error: "Move or remove this vehicle’s coating records before deleting it." });
    if (message.includes("Contact belongs to another client")) return res.status(409).json({ error: "This contact belongs to another client. Use Merge clients to combine their records." });
    if (message.includes("Visit coating")) return res.status(400).json({ error: "Choose a linked client and vehicle for the coating, and check the completed visit date." });
    if (message.includes("Employee not found")) return res.status(404).json({ error: "Employee not found." });
    if (message.includes("Resolve the active or multiple shifts")) return res.status(409).json({ error: message });
    if (message.includes("Employee data changed")) return res.status(409).json({ error: "Attendance changed elsewhere. The workspace has been refreshed." });
    if (message.includes("no longer available") || message.includes("studio block")) return res.status(409).json({ error: "That appointment time is no longer available." });
    if (error instanceof z.ZodError || message.startsWith("Invalid")) return res.status(400).json({ error: "Invalid workspace data." });
    console.error("Testing workspace request failed", message);
    return res.status(500).json({ error: "Could not save or load workspace data." });
  }
}
