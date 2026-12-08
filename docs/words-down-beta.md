# Words Down Daily beta (0.10.89)

6x6, 15 tiles, first seven revealed; date-seeded weighted squares and solvable crossword witness. Scores sum newly formed words' square values including reused letters; 25 bonus for all tiles. 3–6-letter words, existing offline Word Rescue dictionary. First submitted result and partial progress stored in pinned player namespace; practice cannot replace it. Elapsed foreground time only. No swaps, paid hints, ranked leaderboard, Credits, server verification or other modes yet. Daily journey includes local completions. 2586 assertions, 366 consecutive deterministic witness replays. Device/browser testing outstanding.

25 additional simulated UI assertions: navigation, draft restore, replenishment, immutable committed tiles, foreground timer, completion, practice isolation and daily rollover. No real-device test.

## 0.10.90
Pointer Events drag from rack to grid, move uncommitted grid tiles and return them to the rack; tap placement retained. Blank reserve tiles show hidden letter count. Finish › label. Grid Words remains a non-playable roadmap item. 30 simulated UI assertions passed; actual iPhone touch testing pending.

## 0.10.91
From 8 December 2026 UTC, Daily v2 uses countdown scoring. Target is 85% of known full arrangement score rounded down to a multiple of 5. Signed score = target minus earned points, including 25-point full-use bonus. Play continues below zero until finish or all tiles used. Positive finish is an unsuccessful target attempt, but still a submitted Daily result; practice cannot replace it. Earlier days retain v1. Same letter sequences and grids as v1. 366 daily replays and both legacy/new simulated UI tests passed. No ranked backend or rewards added; real device testing pending.

## 0.10.94
From 9 December UTC: v3 target uses 85% of word-only witness score rounded down to five, no completion bonus, three-letter minimum retained with explicit rejection. Four result rows: target, achieved (word points only), letters used, elapsed time. Prior v1/v2 puzzles and results preserved. Future ranked leaderboard proposed: successful bonus-free results only; letters used ascending, earned points descending, elapsed time ascending. No ranked backend yet. 366 daily witnesses tested; historical replays and three UI simulations passed. Real device testing outstanding.

## Efficiency ranking (0.10.95)
From 9 December UTC the bonus-free v3 rules apply; the existing v2 8 December target and scores are preserved. Target remains 85% of a word-only witness rounded down to five. Engine exposes eligibility and ranking comparison for future official play; no ranked backend or wallet rewards are enabled. Short rules and success prompt encourage finishing efficiently. Failed attempts still count as local daily submissions, but are not rankable.
