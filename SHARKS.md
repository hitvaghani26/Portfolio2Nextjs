# Block sharks

This branch replaces the mounted QuietPond effect with BlockSharks. The water
experiment is preserved in Git on `feature/quiet-pond` at `16e851b`.

The simulation and shark geometry are adapted from the local `ascii-sharks`
repository (`stackedlol/ascii-sharks`, revision `a0074c1`). Its MIT license is
retained in `app/lib/ascii-sharks/LICENSE.txt`.

Four sharks and 48 small schooling fish use a transparent Canvas 2D renderer.
Sharks are black/grey square cells, not ASCII characters. There are no water
waves, trails, refraction, colored accents, or background grid. Portfolio HTML
remains native. Padded content rectangles steer sharks away from text and are
cleared after drawing so controls and copy stay legible.

The animation has a pause control, stops in hidden tabs, respects reduced
motion, caps DPR at 1.5, and advances physics in bounded 1/60-second steps.
No new npm packages or external fonts are required.

The unmounted pond source remains available in the checkout; it is not imported
by the page. No files were deleted as part of replacing the effect.
