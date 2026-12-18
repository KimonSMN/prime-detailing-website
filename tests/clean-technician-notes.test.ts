import test from "node:test";
import assert from "node:assert/strict";
import { cleanImportedTechnicianNotes } from "../src/lib/technicianNotes";

test("removes import bookkeeping while retaining technician observations", () => {
  const imported = "Source: Detailing Clients, row 47\r\nSource hm: No\r\nSource time taken: 3\r\nReview: Contact shared with a different name\r\nCleaned leather seats.";
  assert.equal(cleanImportedTechnicianNotes(imported), "Cleaned leather seats.");
  assert.equal(cleanImportedTechnicianNotes("Source: Detailing Clients, row 47\nSource hm: No\nReview: Contact shared with a different name"), "");
});
test("leaves ordinary notes untouched", () => {
  const note = "Review: inspect paint on next visit.\nSource: customer requested this.";
  assert.equal(cleanImportedTechnicianNotes(note), note);
});
