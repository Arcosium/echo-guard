# How we checked a rescue

A before-and-after score is only persuasive if both attempts face the same danger. We needed an answer to a simple question. If a player never presses the shield button, can the escort deliver a different number of crates?

We used OpenAI Codex to implement the simulation, design browser checks and iterate on the layout. JetBrains PyCharm Community 2025.1.3 supported the Python side of the build. We ran the IDE's command-line inspector with the Booth profile on the project, including the Python course generator. We then used PyCharm's bundled pytest runner to exercise the generated course and the game in Chromium. This was a command-line workflow. We did not use Junie or JetBrains Air.

Our first check compares the generated schedule with the version loaded by the browser. The next feeds the same steering targets at simulated 30, 60 and 120 frames per second. It compares pickup and impact ticks and the resulting counts on both runs. A separate check fires one shield 60 ticks before the second of two impacts, verifying the last protected tick. An extra press during protection must consume no charge.

The booth test took the browser offline after loading. It repeated 30 rounds on an accelerated clock and checked that a fresh flight always started with no cargo and an empty hit history. We also added an exit test for sound and keyboard state. We checked that rapid taps and held keys cannot skip the score screen and that a hidden frame works once shown. All seven cases passed in the PyCharm test runner.

For a real-time check we drove Chromium with timed mouse movements and clicks. On one route, three shields stopped six shots. The result went from 12 crates to 18. Those are the results of one automation run, not player study data. An in-person trial would tell us how quickly first-time visitors recognize a two-shot opportunity.

## A failure we could reproduce

A review with Claude flagged a booth problem. A visitor who held Space to protect the pilot could release the key on the score screen and immediately start another flight. The score was saved, but the visitor missed the comparison.

We used Codex to turn that report into a failing browser test before changing the game. We reproduced the skip at 1440 × 900, 390 × 844 and 844 × 390. The fix delays the replay button for 700 ms and ignores keyboard repeats. The test now holds Space across the transition, taps the button and checks that a fresh press still works. The same suite catches a zero-size canvas when a hidden booth display opens.

PyCharm's bundled runner let us check the Python course export and the browser behavior in one run. The seven passing cases are in [test_game.py](test_game.py). The [Booth inspection profile](.idea/inspectionProfiles/Booth.xml) records which Python inspections we selected.
