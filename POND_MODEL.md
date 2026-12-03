# Pond model

The effect uses a linear water model and geometric optics. Visual contrast is
adjustable separately from the physical quantities. It is an approximation for
small waves, not a nonlinear breaking-wave or shoreline simulation.

## Coordinates and units

- 500 CSS pixels represent one metre in the scene.
- Horizontal x/y follow screen coordinates; vertical z points upward.
- GUI depth and swell height are centimetres. Wavelength is metres, damping
  is inverse seconds, light angles are degrees, and IOR is dimensionless.
- The time-scale control slows the entire water model, including swell phases.

## Surface dynamics

Cursor interaction is a moving, elliptical Gaussian **pressure footprint**.
Its orientation comes from measured pointer velocity, not a chosen wave angle.
The pressure amplitude follows Bernoulli's dynamic-pressure term
`q = C*|U|²/2`, with a smooth cap `p/rho = cap*(1-exp(-q/cap))`.
For the cursor, `cap = g*min(0.003, 0.025*h)`; its equilibrium depression is
at most 3 mm or 2.5% of water depth. Fish use a 1 mm / 1% limit. This bounds
the forcing input, not the total wave height after interference. A 100 ms
exponential velocity filter suppresses pointer-event timing spikes.

The solver evolves complex Fourier coefficients of elevation and velocity.
Each mode is a forced, damped oscillator:

`eta_k,tt + 2*gamma*eta_k,t + omega(k)²*eta_k = -k*tanh(k*h)*(p/rho)_k`

with `g = 9.81 m/s²`, depth `h`, surface tension `sigma = 0.0728 N/m`,
and water density `rho = 1000 kg/m³`. The gravity-capillary dispersion is:

`omega² = (g*k + sigma/rho*k³)*tanh(k*h)`.

Different wavelengths therefore travel at different speeds, forming ripple
trains. Using only the nondispersive limit `c = sqrt(g*h)` produces broad pulses
and misses that behaviour. The zero-frequency mode is held at zero, preserving
net volume. Mouse motion over a frame is integrated through the Fourier
transform of a translated Gaussian, including its analytic sinc factor.

Modes are advanced with the exact constant-forcing damped-oscillator solution,
including critical/overdamping. An inverse 2D FFT reconstructs the real height
field for shading. There is no explicit finite-difference CFL timestep limit.
The simulation domain is twice the visible width and height; the central region
is shown, keeping periodic boundaries away from the page edges. Damping reduces
returning waves, but the domain is still a periodic approximation.

Ambient swells are two deterministic plane-wave solutions of the same
gravity-capillary dispersion relation, where `k = 2*pi/wavelength`.

Their amplitudes are limited relative to depth. Sine/cosine represent the wave
solutions and Fourier basis, rather than unrelated animation clocks.

The renderer does not trace contour outlines. Wave shape is visible through
refraction of the text and fish, gentle changes in illumination, and surface
glints. This avoids turning interfering pressure wakes into a web of grey lines.

## Light and depth

Normals are derived from the elevation gradient. View rays and light rays are
refracted using Snell's law; clear water defaults to IOR 1.333. A refracted ray
travels a known distance to the flat bed. Shadow displacement is therefore
`distance * ray.xy / -ray.z`, in the light's direction in world coordinates.
Penumbra width comes from that distance and the light's angular spread.

For readability on a white page, a separate **Refraction amount** control
scales the view-ray offset (default 5). Its length is smoothly limited using
`12*tanh(length/12)` in CSS pixels. This is an explicit artistic screen-space
perturbance, not a change to water's IOR or a claim of calibrated physical optics.
Fish use the same mapping at their shallower depth. The wave dynamics do not
depend on this display gain.

Light concentration uses conservation of ray energy: the source footprint area
divided by the refracted footprint area, estimated with screen-space derivatives.
Contrast is compressed for the white portfolio background; it is not calibrated
photometry. Transmission uses exponential path-length attenuation.

The fish, their filled shadow silhouettes, and the heading mask are sampled in
this same refracted coordinate system. There are no CSS drop shadows or SVG
turbulence filters. In **On pond floor** mode, ink sits on the bed and does not
cast a separated floating shadow. **Floating on water** mode projects a shadow
from the surface to the bed. Native HTML remains for layout and accessibility.
Pinned, rotating project cards keep their existing native text.

Static main headings, body copy, and case-study lists share the refracted bed
plane; their original font and ink colour are captured from the DOM. Navigation,
buttons, and form controls retain native rendering for interaction. The default
bed depth is 12 cm, with 18 px cursor footprint and damping of 2/s. Shorter
ambient wavelengths make the lensing visible within letterforms. These are
scene parameters in the existing equations, not an extra text animation.

Rendering follows depth order: floor ink, projected shadows, swimming fish,
then the water interface. Surface reflection uses Schlick's Fresnel approximation
with an adjustable area-light specular lobe. Highlights pass over the submerged
letters. The lobe is an artistic lighting approximation, not calibrated photometry.

The reduced 2D renderer keeps live HTML and uses depth-based Huygens wavefronts;
it does not claim to reproduce the full WebGL optical model.

## References and checks

- [UCL: finite-depth dispersion and shallow-water speed](https://uclnatsci.github.io/2022/NSCI0018/fluids/waterwaves.html)
- [GPU Gems: water refraction and caustics](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-2-rendering-water-caustics)
- [Evan Wallace's height-field water and geometric optics reference](https://madebyevan.com/webgl-water/)
- [jQuery Ripples: separate radius and refraction/perturbance controls](https://github.com/sirxemic/jquery.ripples)
- [GPU Gems: water surface normals and rendering](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)

See `POND_RESEARCH.md` for the implementation comparison and visual diagnosis.

Run `node --test tests/pond-motion.test.mjs tests/pond-settings.test.mjs tests/pond-physics.test.mjs`.
Tests cover dispersion, forcing rotation and net volume, exact modal energy and
frame-rate independence, inverse FFT stages against a direct Fourier sum,
Snell's law, and shadow direction/depth scaling, plus fish and settings.
