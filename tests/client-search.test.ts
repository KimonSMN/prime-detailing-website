import test from "node:test";
import assert from "node:assert/strict";
import { matchesClientSearch } from "../src/lib/clientSearch";
import type { AdminClient } from "../src/lib/testingAdminData";

const client = (name: string, extra: Partial<AdminClient> = {}): AdminClient => ({
  id: name, name, email: "", phone: "", vehicle: "", ...extra,
});

test("comma-separated searches return either matching client", () => {
  const clients = [client("Πάνος Δημητρίου"), client("Γιώργος Παπαδόπουλος"), client("Μαρία Νικολάου")];
  assert.deepEqual(clients.filter(c => matchesClientSearch(c, "Πανος, Γιωργος")).map(c => c.name),
    ["Πάνος Δημητρίου", "Γιώργος Παπαδόπουλος"]);
  assert.equal(matchesClientSearch(clients[0], "Panos, missing"), true);
  assert.equal(matchesClientSearch(clients[2], "Πανος, Γιωργος"), false);
});

test("each term can match names, vehicles or contacts", () => {
  const c = client("Alex", { vehicles: [{ id: "v", name: "Volvo XC40", color: "", plate: "", notes: "" }],
    phones: ["6939949788"], nameAliases: ["Alexander"] });
  for (const q of ["missing, Volvo", "Alexander, missing", "missing, 693 994 9788", " , Volvo, "])
    assert.equal(matchesClientSearch(c, q), true, q);
  assert.equal(matchesClientSearch(c, " , , "), true);
  assert.equal(matchesClientSearch(c, "missing, other"), false);
});
