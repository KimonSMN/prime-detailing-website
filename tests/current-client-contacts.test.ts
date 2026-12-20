import test from "node:test";
import assert from "node:assert/strict";
import { matchingClient } from "../src/lib/clientContact";

test("replaced contacts and old names cannot link a new booking to the previous client", () => {
  const alex = { name: "Alex", email: "new@example.com", phone: "", emails: ["old@example.com"], nameAliases: ["Petros"] };
  assert.equal(matchingClient([alex], "old@example.com", "", "Petros"), undefined);
  assert.equal(matchingClient([alex], "new@example.com", "", "Different spelling"), alex);
  assert.equal(matchingClient([alex], "another@example.com", "", "Alex"), undefined);
});

test("a current phone still identifies a client when the email is new", () => {
  const client = { name: "Alex", email: "new@example.com", phone: "6944590413" };
  assert.equal(matchingClient([client], "another@example.com", "+30 694 459 0413", "Other"), client);
});
