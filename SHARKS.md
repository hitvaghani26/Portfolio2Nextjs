# Block sharks

This branch replaces the mounted QuietPond effect with BlockSharks. The water
experiment is preserved in Git on `feature/quiet-pond` at `16e851b`.

The simulation and shark geometry are adapted from the local `ascii-sharks`
repository (`stackedlol/ascii-sharks`, revision `a0074c1`). Its MIT license is
retained in `app/lib/ascii-sharks/LICENSE.txt`.

Two smaller sharks use a transparent Canvas 2D renderer. Their relative sizes
are 0.68 and 0.6; tiny schooling fish are disabled.
Sharks are black/grey square cells, not ASCII characters. There are no water
waves, trails, refraction, colored accents, or background grid. Portfolio HTML
remains native. The canvas floats in front of page panels at z-index 30 and uses
`pointer-events: none`. The content wrapper does not create a stacking context,
so navigation, the mobile menu and motion controls remain above the animals.
The renderer never cuts rectangular holes around text or controls.
The fish canvas uses `filter: brightness(0.3)` with `mix-blend-mode: difference`.
The dark blend source produces light-grey fish on white and keeps dark text
readable at crossings. The content wrapper paints an explicit white backdrop
so empty spaces blend consistently instead of exposing a transparent backdrop.
This is a visual treatment, not a guarantee of contrast for every image/color.

The "Pause animations" / "Resume animations" control saves a device-local
preference. It also disables Lenis smooth scrolling, project-card pinning and
rotation, CSS animations and transitions. A device reduced-motion preference
always starts and keeps the page still. The control stays visible, describes
the device setting to screen readers, has a visible keyboard focus and a 44px
minimum target. The decorative canvas is hidden from assistive technology.
The homepage includes a keyboard skip-to-content link. User-played showcase
video retains its own playback controls.

The canvas clears and stops when motion is reduced, stops in hidden tabs,
caps DPR at 1.5, and advances physics in bounded 1/60-second steps.
No new npm packages or external fonts are required.

The unmounted pond source remains available in the checkout; it is not imported
by the page. No files were deleted as part of replacing the effect.

Validation: production build and four focused tests pass. Desktop and 390px
mobile preview checks covered navigation, project links, input fields, the
mobile menu, keyboard activation, and saved pause/resume after reload. In the
paused state the canvas has no pending animation frames, Lenis is unmounted,
project pin spacers are removed, and card transforms revert to `none`.
