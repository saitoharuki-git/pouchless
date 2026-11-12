# Home-screen web app instead of a native iPhone app

Pouchless is a TypeScript/React web app installed to the iPhone home screen, storing data on the device in IndexedDB, rather than a native SwiftUI app. A native app for personal use costs either $99/year (Apple Developer Program) or a reinstall from Xcode every 7 days (free provisioning), while a static web app hosts for free. We accept losing home screen and lock screen widgets, so logging a Pouch is "open the app, tap +1" instead of one tap from a widget.

## Consequences

- Browser storage is less durable than native storage (iOS can evict it under low disk space), so the app requests persistent storage and v1 includes JSON export/import of Logs and the Plan history.
- Home-screen web app storage is separate from Safari's for the same site; the app must be used from the home-screen icon.
- If one-tap widget logging later proves essential, moving to native means rewriting the UI and storage, but the domain core (a pure module) carries over conceptually.
