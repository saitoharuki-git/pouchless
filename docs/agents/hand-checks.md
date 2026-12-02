# Hand-check recipes

Snippets for checking the app in the T3 preview browser (see `CLAUDE.md`, Checking the app by hand). Run them with the preview's evaluate tool. It rejects top-level `await`, so each snippet is wrapped in an async function.

## Start from empty storage

Open `/icon.svg` on the dev server: same origin, no app running. Run:

```js
indexedDB.deleteDatabase("pouchless");
```

Any open app tab closes its connection and reloads.

## Seed a Plan and past Logs

Run this on `/icon.svg`, then navigate to `/`. It clears storage and writes the records as `src/storage/storage.ts` stores them. If that file's `openDB` version or record types have changed since, update this snippet to match. Days are in the browser's time zone, and each Log is at noon, well clear of the day-start time. No day-start time is saved, so it is the 4am default. To test the version 5 upgrade instead, seed at version 4: drop `updatedAt`, `deleted` and `plansUpdatedAt`; to test the setting, add a Log near the day-start time and change it on the Settings screen.

```js
(async () => {
  const plans = [{ baseline: 3, pace: "steady", startDay: "2026-11-12", adjustments: [] }];
  const logDays = ["2026-11-15", "2026-11-15", "2026-11-15", "2026-11-15", "2026-11-18"];

  await new Promise((done, fail) => {
    const request = indexedDB.deleteDatabase("pouchless");
    request.onsuccess = done;
    request.onerror = fail;
  });
  const db = await new Promise((done, fail) => {
    const request = indexedDB.open("pouchless", 5);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("logs", { keyPath: "id" });
      request.result.createObjectStore("plans", { autoIncrement: true });
      request.result.createObjectStore("settings");
      request.result.createObjectStore("purchases", { keyPath: "id" });
    };
    request.onsuccess = () => done(request.result);
    request.onerror = fail;
  });
  const tx = db.transaction(["logs", "plans", "settings"], "readwrite");
  for (const plan of plans) tx.objectStore("plans").add(plan);
  tx.objectStore("settings").put(Date.now(), "plansUpdatedAt");
  logDays.forEach((day, index) => {
    const timestamp = new Date(`${day}T12:00:00`).getTime() + index;
    tx.objectStore("logs").add({ id: `seed-${index}`, timestamp, updatedAt: timestamp, deleted: false });
  });
  await new Promise((done) => (tx.oncomplete = done));
  db.close();
})();
```

## Shift the clock to test a Day rollover

Run this on the app page. It moves the page's clock to just before a day-start time, then fires `visibilitychange`, as if the app came back to the foreground. The app reads the shifted time and sets its rollover timer five seconds out. Read the screen again after six seconds, and reload to restore the real clock.

```js
(async () => {
  const RealDate = Date;
  const realNow = RealDate.now.bind(RealDate);
  const offset = new RealDate("2026-11-20T03:59:55").getTime() - realNow();
  window.Date = class extends RealDate {
    constructor(...args) {
      if (args.length > 0) super(...args);
      else super(realNow() + offset);
    }
    static now() {
      return realNow() + offset;
    }
  };
  document.dispatchEvent(new Event("visibilitychange"));
})();
```

In the preview, `document.visibilityState` is already `"visible"` and can't be redefined, so the app's foreground check passes as it is.
