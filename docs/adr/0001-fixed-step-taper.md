# Fixed-step taper with manual Repeat Step

The Plan lowers the Daily Limit by one Pouch on a fixed Pace (every 14, 7, or 3 Days), regardless of whether the user has been staying under the limit. We chose this over an "earned" taper (where the limit only drops after N Days at or under it) because a fixed schedule gives a predictable Quit Date and keeps steady pressure on. When the schedule gets ahead of the user, they decide for themselves to use Repeat Step; it is never applied automatically, in keeping with the app's trust-yourself stance.

## Considered Options

- **Earned taper**: the limit drops only after a run of Days at or under it. It forgives a bad week, but there's no guaranteed Quit Date and it can stall indefinitely. Rejected, even though it's the more obviously "Duolingo-like" mechanic.
- **Percentage taper**: drops about 10% per interval. Rejected because rounding makes the Steps uneven and harder to understand than "one fewer Pouch."

## Consequences

- A Slip resets the Streak but never changes the Plan. The Plan and the Streak are independent.
- The Quit Date can only move later, through Repeat Step or a slower Pace, and never moves because of Slips.
