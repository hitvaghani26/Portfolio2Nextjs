import { Mesh, Program, Renderer, RenderTarget, Texture, Triangle } from 'ogl';
import type { PondSettings } from './pond-settings';
import type { PondScene } from './pond-scene';
import { PIXELS_PER_METRE, boundedPressure, inverseStages, lightRay, radians, shadowOffset, waveModes, waveSpeed } from './pond-physics';
import { pondSurface, pondVertex } from './pond-shaders';
import { spectralEvolution, spectralInverse } from './pond-spectral';

export interface PondWater {
  readonly optical: boolean;
  resize(width: number, height: number, compact: boolean): void;
  update(seconds: number): void;
  dispose(): void;
}

export function createWater(canvas: HTMLCanvasElement, settings: PondSettings, scene: PondScene): PondWater {
  const context = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'low-power',
  });
  if (!context || !context.getExtension('EXT_color_buffer_float')) throw new Error('Water rendering unavailable');
  const renderer = new Renderer({
    canvas, alpha: true, depth: false, stencil: false, antialias: false,
    dpr: 1, webgl: 2, premultipliedAlpha: true, powerPreference: 'low-power',
  });
  const gl = renderer.gl as WebGL2RenderingContext & { renderer: Renderer };
  const geometry = new Triangle(renderer.gl);
  const texel = new Float32Array([1 / 128, 1 / 128]), cell = new Float32Array([0.008, 0.008]);
  const size = new Float32Array([1, 1]), domain = new Float32Array([1, 1]);
  const resolution = new Float32Array([128, 128]), fftResolution = new Int32Array([128, 128]);
  const sources = Array<number>(12).fill(0), motion = Array<number>(12).fill(0);
  const previous = new Float64Array(6).fill(NaN);
  const fishUniforms = Array<number>(8).fill(0), opacity = new Float32Array(2);
  const floatTarget = () => new RenderTarget(renderer.gl, {
    width: 128, height: 128, depth: false, type: gl.FLOAT,
    internalFormat: gl.RGBA32F, format: gl.RGBA, minFilter: gl.NEAREST, magFilter: gl.NEAREST,
  });
  const modes = [floatTarget(), floatTarget()];
  const work = [floatTarget(), floatTarget()];
  const heightField = new RenderTarget(renderer.gl, {
    width: 128, height: 128, depth: false, type: gl.HALF_FLOAT,
    internalFormat: gl.RGBA16F, format: gl.RGBA, minFilter: gl.LINEAR, magFilter: gl.LINEAR,
  });
  const allTargets = [...modes, ...work, heightField];
  const textTexture = new Texture(renderer.gl, { image: scene.textMask, flipY: false, generateMipmaps: false });
  const fishTexture = new Texture(renderer.gl, { image: scene.fishAtlas, flipY: false, generateMipmaps: false });
  const modeProgram = new Program(renderer.gl, {
    vertex: pondVertex, fragment: spectralEvolution, depthTest: false, depthWrite: false, cullFace: false,
    uniforms: { tModes: { value: modes[0].texture }, uResolution: { value: resolution }, uDomain: { value: domain },
      uSources: { value: sources }, uMotion: { value: motion }, uDt: { value: 1 / 60 },
      uDepth: { value: settings.depth / 100 }, uDamping: { value: settings.damping } },
  });
  const fftProgram = new Program(renderer.gl, {
    vertex: pondVertex, fragment: spectralInverse, depthTest: false, depthWrite: false, cullFace: false,
    uniforms: { tInput: { value: modes[0].texture }, uResolution: { value: fftResolution },
      uSpan: { value: 2 }, uAxis: { value: 0 }, uFirst: { value: 1 } },
  });
  const surfaceProgram = new Program(renderer.gl, {
    vertex: pondVertex, fragment: pondSurface, transparent: true, depthTest: false, depthWrite: false, cullFace: false,
    uniforms: { tState: { value: heightField.texture }, tText: { value: textTexture }, tFish: { value: fishTexture },
      uTexel: { value: texel }, uCell: { value: cell }, uSize: { value: size },
      uTime: { value: 0 }, uDepth: { value: settings.depth / 100 }, uIOR: { value: settings.refraction },
      uWaveA: { value: [0, 0, 0, 0] }, uWaveB: { value: [0, 0, 0, 0] },
      uLight: { value: lightRay(settings) }, uLightSpread: { value: radians(settings.lightSpread) },
      uContrast: { value: settings.waveStrength }, uCaustics: { value: settings.caustics },
      uRefractionAmount: { value: settings.refractionAmount }, uGloss: { value: settings.surfaceGloss },
      uTextMode: { value: 2 }, uTextShadow: { value: settings.shadowOpacity }, uFishShadow: { value: settings.fishShadow },
      uFish: { value: fishUniforms }, uFishOpacity: { value: opacity }, uScroll: { value: 0 } },
  });
  const programs = [modeProgram, fftProgram, surfaceProgram];
  if (programs.some((program) => !gl.getProgramParameter(program.program, gl.LINK_STATUS))) throw new Error('Water shaders failed to link');
  const modeMesh = new Mesh(renderer.gl, { geometry, program: modeProgram });
  const fftMesh = new Mesh(renderer.gl, { geometry, program: fftProgram });
  const surfaceMesh = new Mesh(renderer.gl, { geometry, program: surfaceProgram });
  let read = 0, elapsed = 0, textVersion = -1;
  let stages = inverseStages(128, 128);

  function clear() {
    gl.clearColor(0, 0, 0, 0);
    for (const target of allTargets) { renderer.bindFramebuffer(target); gl.clear(gl.COLOR_BUFFER_BIT); }
    renderer.bindFramebuffer(); previous.fill(NaN);
  }
  clear();
  return {
    optical: true,
    resize(width, height, compact) {
      size.set([width, height]);
      // Double-sized domain: only its central half is visible. This keeps
      // periodic Fourier boundaries away from the cursor and page edges.
      domain.set([2 * width / PIXELS_PER_METRE, 2 * height / PIXELS_PER_METRE]);
      const longest = compact ? 256 : 512;
      const pow2 = (value: number) => Math.max(128, 2 ** Math.round(Math.log2(value)));
      const w = width >= height ? longest : pow2(longest * width / height);
      const h = height >= width ? longest : pow2(longest * height / width);
      resolution.set([w, h]); fftResolution.set([w, h]);
      stages = inverseStages(w, h);
      renderer.dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      renderer.setSize(width, height);
      allTargets.forEach((target) => target.setSize(w, h));
      texel.set([1 / w, 1 / h]); cell.set([domain[0] / w, domain[1] / h]);
      clear();
    },
    update(seconds) {
      const dt = seconds * settings.waveSpeed;
      elapsed += dt;
      const sim = modeProgram.uniforms, surface = surfaceProgram.uniforms;
      sim.uDepth.value = settings.depth / 100; sim.uDt.value = dt; sim.uDamping.value = settings.damping;
      for (let i = 0; i < 3; i++) {
        const actor = i === 0 ? scene.mouse : scene.fish[i - 1];
        const x = ((actor?.x || 0) + size[0] * 0.5) / PIXELS_PER_METRE;
        const y = ((actor?.y || 0) + size[1] * 0.5) / PIXELS_PER_METRE;
        const vx = (actor?.vx || 0) / (PIXELS_PER_METRE * settings.waveSpeed);
        const vy = (actor?.vy || 0) / (PIXELS_PER_METRE * settings.waveSpeed);
        const offset = i * 4;
        sources[offset] = x; sources[offset + 1] = y;
        sources[offset + 2] = (i === 0 ? settings.rippleRadius : 12) / PIXELS_PER_METRE;
        const strength = i === 0 ? (scene.mouse.active ? settings.cursorForce : 0) : settings.fishWake;
        sources[offset + 3] = boundedPressure(Math.hypot(vx, vy), strength, settings.depth / 100, i > 0);
        motion[offset] = vx; motion[offset + 1] = vy;
        motion[offset + 2] = Number.isFinite(previous[i * 2]) ? previous[i * 2] : x;
        motion[offset + 3] = Number.isFinite(previous[i * 2 + 1]) ? previous[i * 2 + 1] : y;
        previous[i * 2] = x; previous[i * 2 + 1] = y;
      }
      sim.tModes.value = modes[read].texture;
      const write = 1 - read;
      renderer.render({ scene: modeMesh, target: modes[write] }); read = write;
      // Sum the evolved complex Fourier coefficients into a real elevation
      // field. No explicit PDE timestep/CFL restriction is required.
      let input = modes[read].texture, workIndex = 0;
      for (const { axis, span, first, final } of stages) {
          const target = final ? heightField : work[workIndex];
          fftProgram.uniforms.tInput.value = input;
          fftProgram.uniforms.uSpan.value = span;
          fftProgram.uniforms.uAxis.value = axis;
          fftProgram.uniforms.uFirst.value = first ? 1 : 0;
          renderer.render({ scene: fftMesh, target });
          input = target.texture; workIndex = 1 - workIndex;
      }
      const waves = waveModes(settings);
      surface.uWaveA.value = waves[0]; surface.uWaveB.value = waves[1];
      surface.uTime.value = elapsed; surface.uDepth.value = settings.depth / 100;
      surface.uIOR.value = settings.refraction; surface.uLight.value = lightRay(settings);
      surface.uLightSpread.value = radians(settings.lightSpread);
      surface.uContrast.value = settings.waveStrength; surface.uCaustics.value = settings.caustics;
      surface.uRefractionAmount.value = settings.refractionAmount; surface.uGloss.value = settings.surfaceGloss;
      surface.uTextMode.value = settings.textTreatment === 'Off' ? 0 : settings.textTreatment === 'Shadow' ? 1 : 2;
      surface.uTextShadow.value = settings.shadowOpacity; surface.uFishShadow.value = settings.fishShadow;
      surface.uScroll.value = scene.scrollY - scene.captureScrollY;
      scene.fish.forEach((fish, i) => {
        fishUniforms[i * 4] = fish.x; fishUniforms[i * 4 + 1] = fish.y;
        fishUniforms[i * 4 + 2] = fish.angle; fishUniforms[i * 4 + 3] = fish.scale; opacity[i] = fish.opacity;
      });
      if (textVersion !== scene.textVersion) { textTexture.needsUpdate = true; textVersion = scene.textVersion; }
      fishTexture.needsUpdate = true;
      renderer.render({ scene: surfaceMesh });
    },
    dispose() {
      geometry.remove();
      for (const program of programs) { program.remove(); gl.deleteShader(program.vertexShader); gl.deleteShader(program.fragmentShader); }
      for (const target of allTargets) { target.textures.forEach((texture) => gl.deleteTexture(texture.texture)); gl.deleteFramebuffer(target.buffer); }
      gl.deleteTexture(textTexture.texture); gl.deleteTexture(fishTexture.texture);
    },
  };
}

// Reduced renderer: Huygens wavefronts use the same depth-based propagation
// speed and exponential damping. Live HTML is retained without rasterization.
export function createFallbackWater(canvas: HTMLCanvasElement, settings: PondSettings, scene: PondScene): PondWater {
  const ctx = canvas.getContext('2d');
  let width = 1, height = 1, timer = 0;
  const fronts: { x: number; y: number; radius: number; age: number; strength: number }[] = [];
  return {
    optical: false,
    resize(w, h) { width = w; height = h; canvas.width = w; canvas.height = h; fronts.length = 0; },
    update(seconds) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      const dt = seconds * settings.waveSpeed;
      timer += dt;
      const speed = Math.hypot(scene.mouse.vx, scene.mouse.vy);
      if (scene.mouse.active && settings.cursorForce > 0 && speed > 8 && timer > 0.18) {
        if (fronts.length >= 12) fronts.shift();
        fronts.push({ x: scene.mouse.x, y: scene.mouse.y, radius: settings.rippleRadius, age: 0, strength: Math.min(1, speed / 800) });
        timer = 0;
      }
      const c = waveSpeed(settings.depth / 100) * PIXELS_PER_METRE;
      for (let i = fronts.length - 1; i >= 0; i--) {
        const front = fronts[i];
        front.age += dt;
        const r = front.radius + c * front.age;
        const amplitude = Math.exp(-settings.damping * front.age) * Math.sqrt(front.radius / r) * front.strength;
        if (amplitude < 0.02) { fronts.splice(i, 1); continue; }
        ctx.strokeStyle = 'rgba(75,85,78,' + Math.min(0.035, amplitude * 0.04 * settings.waveStrength) + ')';
        ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.arc(front.x, front.y, r, 0, Math.PI * 2); ctx.stroke();
      }
      const shift = shadowOffset(settings.depth / 100 * 0.55, lightRay(settings), settings.refraction);
      for (let i = 0; i < scene.fish.length; i++) {
        const fish = scene.fish[i];
        // Project in world coordinates before the fish's own rotation.
        ctx.save();
        ctx.globalAlpha = fish.opacity * settings.fishShadow;
        ctx.translate(fish.x + shift.x * PIXELS_PER_METRE, fish.y + shift.y * PIXELS_PER_METRE);
        ctx.rotate(fish.angle); ctx.scale(fish.scale, fish.scale);
        ctx.filter = 'brightness(0)';
        ctx.drawImage(scene.fishAtlas, i * 128, 64, 128, 64, -64, -32, 128, 64);
        ctx.restore();
        ctx.save(); ctx.globalAlpha = fish.opacity;
        ctx.translate(fish.x, fish.y); ctx.rotate(fish.angle); ctx.scale(fish.scale, fish.scale);
        ctx.drawImage(scene.fishAtlas, i * 128, 0, 128, 64, -64, -32, 128, 64);
        ctx.restore();
      }
    },
    dispose() { fronts.length = 0; ctx?.clearRect(0, 0, width, height); },
  };
}
