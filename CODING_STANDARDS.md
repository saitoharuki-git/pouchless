# Coding standards

Judgement calls for the reviewer. Anything mechanical is enforced by `npm run check` (typecheck, oxlint, Prettier, tests) instead of being listed here.

## Domain rules live in the core

The UI and storage are thin: the UI renders what the core returns, and storage converts records. A domain rule (validating a Baseline, which Day a Plan starts on, anything from the spec's Step, Streak or Day rules) that appears in `src/ui/` or `src/storage/` is a violation, even as a one-line calculation. The fix is a small pure core entry point with its own tests (see `.scratch/v1/spec.md`, Testing Decisions, Core seams).

## Day-based rules are tested at their edges

A test suite for any rule that depends on which Day it is covers each edge that applies:

- a Day before the Plan's start Day
- the start Day itself
- the last Day before a Step, and the Step's Day
- the Day the Daily Limit reaches 0, and a Day well after it
- a Day boundary moment: just before and exactly at the day-start time

Flag a new or changed Day-based rule whose tests skip an applicable edge.

## Domain vocabulary

Names, comments, test names and UI text use the terms in `GLOSSARY.md`, and none of its _Avoid_ words. For example, a Day is a "Day", never a "date" (but "Quit Date" is a glossary term).
