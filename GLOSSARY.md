# Pouchless

A personal app for tracking nicotine pouch use and gradually tapering it down to zero.

## Language

**Pouch**:
A single nicotine pouch used by the user. Pouches are counted, not measured; strength and brand are not tracked.
_Avoid_: Dose, hit, snus

**Log**:
The record that one Pouch was used at a particular moment.
_Avoid_: Entry, event, check-in

**Day**:
The period from the first time the wall clock reaches the day-start time (default 4am) until the next Day starts, not calendar midnight. A Pouch used at 1am counts toward the previous Day. On a night the clocks go back over the day-start time, the Day starts at its first reading.
_Avoid_: Date, calendar day

**Quit**:
The end goal of the app: reaching and staying at zero Pouches per Day.
_Avoid_: Cut down, reduce

## Plan

**Baseline**:
The user's usual number of Pouches per Day before starting, entered by the user at setup. The Plan starts from it.
_Avoid_: Starting point, average

**Plan**:
The schedule that lowers the Daily Limit from the Baseline to zero by fixed Steps over time.
_Avoid_: Program, schedule, taper

**Step**:
A scheduled drop of the Daily Limit by a fixed number of Pouches, which happens on a fixed cadence whatever the user's recent performance.
_Avoid_: Level, stage

**Pace**:
How often a Step happens, chosen from presets: Gentle (every 14 Days), Steady (every 7 Days), or Fast (every 3 Days). Each Step removes one Pouch.
_Avoid_: Speed, rate, difficulty

**Repeat Step**:
A user-initiated action that holds the current Daily Limit for one more Pace interval, pushing every remaining Step back by that amount.
_Avoid_: Pause, slow down, retry

**Adjustment**:
A Repeat Step or Pace change, made to the current Plan on a Day. A Plan's Adjustments are kept in the order they were made.
_Avoid_: Edit, modification

**Quit Date**:
The projected Day the Daily Limit reaches zero, given the Baseline, the Pace, and any Repeat Steps.
_Avoid_: End date, target date

**Daily Limit**:
The most Pouches the Plan allows on a given Day.
_Avoid_: Target, allowance, budget

## Spending

**Can**:
A container of Pouches the user buys.
_Avoid_: Tin, box, pack

**Purchase**:
The record that one Can was bought at a particular moment and price. A Purchase keeps its price when the Can Price changes later.
_Avoid_: Order, transaction, expense

**Can Price**:
What the user pays for one Can, used for each new Purchase. It is €4.90 until the user changes it.
_Avoid_: Cost, rate

## Progress

**Streak**:
The number of consecutive Days on which the user stayed at or under that Day's Daily Limit.
_Avoid_: Run, chain

**Slip**:
A Day on which the user used more Pouches than that Day's Daily Limit. A Slip resets the Streak but does not change the Plan.
_Avoid_: Failure, relapse, cheat day

**New Plan**:
A fresh Plan the user chooses to start from a newly entered Baseline, replacing the current one. It is never started automatically.
_Avoid_: Reset, restart
