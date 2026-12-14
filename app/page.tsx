"use client";
import { useState, useEffect } from "react";
import { Sun, ArrowRight, UserRound, X } from "lucide-react";
import type { Room, Stay } from "../generated/db";
const date = (offset: number) =>
  new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
type Booking = Stay & { guest?: { handle: string } };
export default function Home() {
  const [arrival, A] = useState(""),
    [departure, D] = useState(""),
    [guests, G] = useState(2);
  const [rooms, R] = useState<Room[] | null>(null),
    [choice, C] = useState<Room | null>(null),
    [view, V] = useState(""),
    [message, M] = useState(""),
    [busy, W] = useState(false);
  const [user, U] = useState(""),
    [stays, S] = useState<Booking[]>([]),
    [key, K] = useState(""),
    [units, T] = useState<Room[] | null>(null);
  const nights = (Date.parse(departure) - Date.parse(arrival)) / 86400000;
  async function api(action: string, data: object = {}, staff = "") {
    const res = await fetch("/api/stays", {
      method: "POST",
      headers: { "content-type": "application/json", "x-key": staff },
      body: JSON.stringify({ action, ...data }),
    });
    const result = await res.json();
    if (!res.ok) throw Error(result.error);
    return result;
  }
  async function run(task: () => Promise<void>) {
    W(true);
    M("");
    try {
      await task();
    } catch (e) {
      M(e instanceof Error ? e.message : "Please try again.");
    } finally {
      W(false);
    }
  }
  async function mine() {
    const info = await api("mine");
    U(info.handle || "");
    S(info.stays);
  }
  async function find(a = arrival, d = departure) {
    R(await api("search", { arrival: a, departure: d, guests }));
  }
  useEffect(() => {
    const a = date(1),
      d = date(3);
    A(a);
    D(d);
    run(async () => {
      await mine();
      await find(a, d);
    });
  }, []);
  function close() {
    V("");
    C(null);
    K("");
    T(null);
    M("");
  }
  async function staff(action = "admin", data: object = {}) {
    const info = await api(action, data, key);
    T(info.rooms);
    S(info.stays);
  }
  function account() {
    run(async () => {
      await mine();
      V(user ? "My stays" : "Sign in");
    });
  }
  function reset() {
    R(null);
    M("");
  }
  const auth = view === "Sign in" || view === "Register";
  return (
    <>
      <div className="hero">
        <header className="flex justify-between items-center">
          <strong>
            <Sun /> Casa Solé
          </strong>
          <button disabled={busy} onClick={account}>
            <UserRound size={17} />
            {user ? "My stays" : "Sign in"}
          </button>
        </header>
        <div className="intro">
          <small>THE ISLAND COLLECTION</small>
          <h1>At the water’s edge</h1>
          <a href="#rooms">Discover our rooms ↓</a>
        </div>
      </div>
      <main>
        <form
          className="dates"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await find();
              document
                .getElementById("rooms")
                ?.scrollIntoView({ behavior: "smooth" });
            });
          }}
        >
          <label>
            Check-in
            <input
              required
              type="date"
              value={arrival}
              min={date(0)}
              onChange={(e) => {
                A(e.target.value);
                reset();
              }}
            />
          </label>
          <label>
            Check-out
            <input
              required
              type="date"
              value={departure}
              min={arrival}
              onChange={(e) => {
                D(e.target.value);
                reset();
              }}
            />
          </label>
          <label>
            Guests
            <select
              value={guests}
              onChange={(e) => {
                G(+e.target.value);
                reset();
              }}
            >
              {[1, 2, 3, 4].map((i) => (
                <option key={i} value={i}>
                  {i} guest{i === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </label>
          <button className="gold" disabled={busy}>
            Check availability <ArrowRight size={18} />
          </button>
        </form>
        {!view && message && <p role="alert">{message}</p>}
        <section id="rooms">
          <small>STAY WITH US</small>
          <h2>Rooms & villas</h2>
          {!rooms ? (
            <p>
              {busy
                ? "Checking availability…"
                : "Check availability to see matching rooms."}
            </p>
          ) : !rooms.length ? (
            <p>No rooms match. Try different dates or fewer guests.</p>
          ) : (
            <div className="grid md:grid-cols-3 gap-7">
              {rooms.map((r) => (
                <article key={r.id}>
                  <div className="photo">
                    <img src={"/" + r.image + ".jpg"} alt={r.name} />
                  </div>
                  <h3>{r.name}</h3>
                  <p>
                    Up to {r.capacity} guests · ${r.rate} per night
                  </p>
                  <button
                    disabled={busy}
                    onClick={() => {
                      C(r);
                      M("");
                      V(user ? "Review stay" : "Sign in");
                    }}
                  >
                    Reserve · ${r.rate * nights} total <ArrowRight size={17} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
        <footer className="flex justify-between">
          <span>Casa Solé · Demo hotel · USD</span>
          <button onClick={() => V("Staff")}>Staff</button>
        </footer>
      </main>
      {view && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) close();
          }}
        >
          <div className="flex justify-between items-center">
            <h3>{view}</h3>
            <button disabled={busy} aria-label="Close" onClick={close}>
              <X />
            </button>
          </div>
          {message && <p role="alert">{message}</p>}
          {auth && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(e.currentTarget));
                run(async () => {
                  await api(view === "Register" ? "join" : "login", data);
                  await mine();
                  V(choice ? "Review stay" : "My stays");
                });
              }}
            >
              <p>
                Demo only. Use a fictional username and a unique test password.
              </p>
              <label>
                Username
                <input name="handle" required />
              </label>
              <label>
                Password
                <input name="password" type="password" minLength={8} required />
              </label>
              <button disabled={busy} className="gold">
                {view}
              </button>
              <button
                type="button"
                onClick={() => {
                  M("");
                  V(view === "Register" ? "Sign in" : "Register");
                }}
              >
                {view === "Register" ? "Already registered?" : "Create account"}
              </button>
            </form>
          )}
          {view === "Review stay" && choice && (
            <>
              <p>
                {choice.name} · {guests} guests
              </p>
              <p>
                {arrival} → {departure}
              </p>
              <p>
                {nights} nights × ${choice.rate} = ${choice.rate * nights}
              </p>
              <button
                className="gold"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("reserve", {
                      arrival,
                      departure,
                      guests,
                      roomId: choice.id,
                    });
                    V("My stays");
                    C(null);
                    await mine();
                    await find();
                    M("Stay confirmed. No payment taken.");
                  })
                }
              >
                Confirm demo booking
              </button>
            </>
          )}
          {view === "Staff" && !units && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => staff());
              }}
            >
              <label>
                Staff key
                <input
                  required
                  type="password"
                  value={key}
                  onChange={(e) => K(e.target.value)}
                />
              </label>
              <button disabled={busy} className="gold">
                Unlock
              </button>
            </form>
          )}
          {units?.map((r) => (
            <div className="line" key={r.id}>
              {r.name}
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await staff("toggle", { roomId: r.id, active: !r.active });
                    if (rooms) await find();
                  })
                }
              >
                {r.active ? "Pause" : "Reopen"}
              </button>
            </div>
          ))}
          {(units || view === "My stays") && (
            <>
              <p>
                {units ? "All reservations" : user} · {stays.length}
              </p>
              {stays.map((s) => (
                <div key={s.id} className="line">
                  <div>
                    {s.guest?.handle} · {s.roomId} · ${s.total}
                    <br />
                    {s.arrival} → {s.departure}
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Cancel this reservation?"))
                        run(async () => {
                          await api("cancel", { id: s.id }, units ? key : "");
                          if (units) await staff();
                          else await mine();
                          if (rooms) await find();
                        });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              ))}
              {!units && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("logout");
                      U("");
                      S([]);
                      close();
                    })
                  }
                >
                  Sign out
                </button>
              )}
            </>
          )}
        </dialog>
      )}
    </>
  );
}
