import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const call = (action, data = {}, cookie = "") =>
  fetch("http://127.0.0.1:8185/api/stays", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ action, ...data }),
  });
const date = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const stay = {
  roomId: "palm",
  guests: 2,
  arrival: date(300),
  departure: date(303),
};
async function signup() {
  const response = await call("join", {
    handle: randomUUID().slice(0, 16),
    password: randomUUID(),
  });
  assert.equal(response.status, 200);
  return response.headers.get("set-cookie").split(";")[0];
}
test("invalid intervals and calendar dates", async () => {
  for (const departure of [date(300), date(299), date(331), "2030-02-30"])
    assert.equal((await call("search", { ...stay, departure })).status, 400);
});
test("protect staff and guest actions", async () => {
  assert.equal((await call("admin")).status, 403);
  assert.equal((await call("reserve", stay)).status, 401);
});
test("capacity enforced on search and reservation", async () => {
  const request = { ...stay, guests: 4 };
  assert.equal((await (await call("search", request)).json()).length, 1);
  assert.equal((await call("reserve", request, await signup())).status, 409);
});
test("one winner, correct price, exclusive checkout, ownership and cancellation", async () => {
  const users = await Promise.all([signup(), signup()]);
  const responses = await Promise.all(
    users.map((cookie) => call("reserve", stay, cookie)),
  );
  const winner = responses.findIndex((r) => r.status === 201);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  const booking = await responses[winner].json();
  assert.equal(booking.total, 555);
  assert.equal(
    (await call("cancel", { id: booking.id }, users[1 - winner])).status,
    404,
  );
  const next = await call(
    "reserve",
    { ...stay, arrival: date(303), departure: date(305) },
    users[0],
  );
  assert.equal(next.status, 201);
  assert.equal(
    (await call("cancel", { id: (await next.json()).id }, users[0])).status,
    200,
  );
  assert.equal(
    (await call("cancel", { id: booking.id }, users[winner])).status,
    200,
  );
  assert.ok(
    (await (await call("search", stay)).json()).some((r) => r.id === "palm"),
  );
});
