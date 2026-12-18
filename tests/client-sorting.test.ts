import test from "node:test";
import assert from "node:assert/strict";
import { sortClients, type ClientSummary } from "../src/lib/clientSorting";

test("clients can be sorted by vehicle count, visits and revenue in either direction", () => {
  const rows = [
    { client: { id: "a", name: "Alex", email: "", phone: "", vehicle: "Volvo" }, visits: [], revenue: 0 },
    { client: { id: "b", name: "Bia", email: "", phone: "", vehicle: "", vehicles: [
      { id: "1", name: "BMW", color: "", plate: "", notes: "" },
      { id: "2", name: "Toyota", color: "", plate: "", notes: "" },
    ] }, visits: [{ date: "2026-12-01" }, { date: "2026-11-01" }], revenue: 200 },
  ] as ClientSummary[];
  const names = (key: Parameters<typeof sortClients>[1], direction: "asc" | "desc") =>
    sortClients(rows, key, direction).map(row => row.client.name);
  assert.deepEqual(names("vehicles", "desc"), ["Bia", "Alex"]);
  assert.deepEqual(names("visits", "asc"), ["Alex", "Bia"]);
  assert.deepEqual(names("revenue", "desc"), ["Bia", "Alex"]);
  assert.deepEqual(names("vehicleName", "asc"), ["Bia", "Alex"]);
  assert.equal(rows[0].client.name, "Alex");
});
