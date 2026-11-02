# Water effect R&D — 28 October 2026

## What failed in the earlier version

The portfolio had mathematically propagating waves, but the visible cues did
not read as water. The rendered grey contour lines outlined every interference
feature. A moving cursor could depress the surface by up to 20% of the water
depth, generating much more activity than a gentle pointer interaction needed.
Meanwhile the literal 12 cm ray path moved most letters only a few pixels.
Increasing ripple size or adding more contours amplified the wrong cue.

The new visual priority is legible typography seen through a calm, refracting
surface. Mouse motion contributes a small, short-lived disturbance.

## Primary references

| Reference | What it demonstrates | Application here |
| --- | --- | --- |
| [Evan Wallace — WebGL Water](https://madebyevan.com/webgl-water/) and [source](https://github.com/evanw/webgl-water/blob/master/water.js) | Height, surface normals, refraction, reflection and caustics work together. | Keep a shared elevation field for optics; remove contour illustration. |
| [Pim Schreurs — jQuery Ripples](https://github.com/sirxemic/jquery.ripples) | Ripple radius and visual perturbance are independent controls. | Small cursor footprint can still cause visible text lensing. |
| [GPU Gems, chapter 1](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) | Fine surface normals carry much of the water appearance; physical parameters and rendering choices serve different roles. | Retain deterministic wave modes and derive lighting and distortion from their normals. |
| [Codrops — Water-like Distortion](https://tympanus.net/codrops/2019/10/08/creating-a-water-like-distortion-effect-with-three-js/) | Scene content must be distorted for a convincing interactive web effect. | Main text is a refracted texture, while native HTML retains semantics and layout. |

These references inform the approach; their source code has not been copied
into this project. The effect remains a stylized linear-water approximation.

## Library decision

Keep the existing OGL renderer. It already supplies floating-point render
targets, shader programs, and textures. A switch to Three.js would require the
same scene/text capture and optical work. jQuery Ripples is useful as a reference
but targets background images; adding jQuery would not make native text refract.
No new runtime dependency is needed.

## Implemented changes

1. Remove the Hessian/crest contour pass. This also removes its extra texture
   samples from the fullscreen fragment shader.
2. Smoothly saturate cursor pressure. Its equilibrium depression is limited to
   the smaller of 3 mm and 2.5% of depth. Fish have a lower limit. This constrains
   input energy even during a rapid sweep; it is not a bound on every resulting
   interference peak.
3. Use an 18 px pressure footprint, stronger damping, and a 100 ms pointer
   velocity filter. Velocity and source travel still determine wake direction.
4. Separate optical perturbance from wave size. Snell-derived view displacement
   receives an explicit display gain, then a smooth 12 px length limit. This
   makes letterforms visibly lens without requiring large surface waves.
5. Put a broad specular highlight above the submerged scene. It moves with the
   surface normal and gently washes over letters and fish.
6. Retain original fonts/colours and the text overscan used during scrolling.
   Links, forms and navigation remain native. Reduced-motion and paused states
   restore ordinary HTML rendering.

## Verification

Numerical checks include a production-used pressure saturation test, zero input
at rest, dispersion, damping, inverse FFT reconstruction, refraction direction,
and frame-rate-independent modal integration. Visual verification must also
cover fast/repeated cursor sweeps, idle recovery, text readability, scrolling,
pause/resume, and a narrow viewport. A passing build alone is insufficient.

Completed for this revision: all 18 numerical/movement/settings tests, TypeScript,
lint on the changed runtime modules, and the production build passed. Browser
checks covered repeated fast sweeps, idle recovery, Original/submerged switching,
and home/project layouts at desktop and 390 px width. No shader errors were seen.

The final appearance is deliberately art-directed for a white portfolio.
Perfectly clear water above a uniform white floor has few visible cues; stronger
scene perturbance and gentle highlights make those cues readable without adding
a textured pool background or a network of outline strokes.
