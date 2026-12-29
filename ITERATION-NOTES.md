# Iteration notes

These notes describe changes made while building and checking this deliverable. They are not presented as external tester feedback.

1. Built a local-only reference with an original primitive-based theatre scene, three distinct troupe silhouettes, a three-act encounter, visible intent cards, initiative reorder, target selection, and Beat actions. Kept art and rules source in project files so the build can be reviewed without external resources.
2. Added a deterministic Node acceptance route. It exposed incorrect assumptions about order movement and phase timing in the test itself; the assertions were aligned to the actual queue and public intent timing.
3. Initial final-boss tuning allowed a damage-only first-cue loop to win. Raised the Regent’s health and changed its third-round sweep to a 20-damage group cue. The fixed route still wins by clearing both Main-Springs, repairing/guarding the troupe, then spending Beat to cancel each dangerous Regent cue.
4. Added a raw loopback HTTP check after the first Host-header attempt did not reliably set a non-default Host through Fetch. The check now sends a direct local TCP HTTP request and confirms the server refuses a `localhost` Host; the smoke test stops the short-lived server process at completion.
5. Edge exposed an empty stage and incomplete panels on entry. The view had attempted to count a getter missing from the snapshot. Count the living entries in the snapshot instead. Elapsed time now comes directly from the update interval.
6. A fixed desktop grid and a resize observer keep the drawing buffer within the stage panel. Health fill elements now occupy a block and the second hand advances independently. A second Edge run showed the whole command deck without page scrolling.
7. A win by repeated interruption never executes the bell. An independent check of the unopposed cue revealed that 25 would be applied where 20 was displayed. The boss sweep now honors 20. A regression asserts all three HP differences. The loss replay in Edge confirmed the 20-point hit, along with the revised defeated labels and terminal restart focus.
