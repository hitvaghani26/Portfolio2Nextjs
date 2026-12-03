export type Obstacle = { left: number; right: number; top: number; bottom: number };
export type PondFish = {
  x: number; y: number; angle: number; phase: number; speed: number;
  flick: number; cooldown: number; wake: number; opacity: number;
};

export function createFish(width: number, height: number): PondFish[] {
  return [
    { x: width * 0.15, y: height * 0.3, angle: 0.7, phase: 0, speed: 23, flick: 0, cooldown: 0, wake: 0, opacity: 0 },
    { x: width * 0.84, y: height * 0.73, angle: -2.4, phase: 2.3, speed: 19, flick: 0, cooldown: 0, wake: 0.2, opacity: 0 },
  ];
}

export function moveFish(
  fish: PondFish, other: PondFish, obstacles: Obstacle[],
  pointer: { x: number; y: number; active: boolean },
  width: number, height: number, time: number, dt: number,
) {
  const compact = width < 700;
  const margin = compact ? 29 : 55;
  const wander = fish.phase + Math.sin(time * 0.105 + fish.phase) * 1.7
    + Math.sin(time * 0.23 + fish.phase) * 0.35;
  let ax = Math.cos(wander);
  let ay = Math.sin(wander);
  const edge = compact ? 52 : 100;
  ax += Math.max(0, (edge - fish.x) / edge) * 3 - Math.max(0, (fish.x - width + edge) / edge) * 3;
  ay += Math.max(0, (edge - fish.y) / edge) * 3 - Math.max(0, (fish.y - height + edge) / edge) * 3;

  let overlaps = false;
  for (const rect of obstacles) {
    const padding = compact ? 18 : 32;
    const x = Math.max(rect.left, Math.min(fish.x, rect.right));
    const y = Math.max(rect.top, Math.min(fish.y, rect.bottom));
    let dx = fish.x - x;
    let dy = fish.y - y;
    let distance = Math.hypot(dx, dy);
    if (distance < 1) {
      overlaps = true;
      const sides = [fish.x - rect.left, rect.right - fish.x, fish.y - rect.top, rect.bottom - fish.y];
      const side = sides.indexOf(Math.min(...sides));
      dx = side === 0 ? -1 : side === 1 ? 1 : 0;
      dy = side === 2 ? -1 : side === 3 ? 1 : 0;
      distance = 1;
    }
    if (distance < padding) {
      const force = (1 - distance / padding) * 3.2;
      ax += dx / distance * force;
      ay += dy / distance * force;
    }
  }

  const separation = Math.hypot(fish.x - other.x, fish.y - other.y);
  if (separation > 0 && separation < 110) {
    ax += (fish.x - other.x) / separation * (1 - separation / 110) * 2;
    ay += (fish.y - other.y) / separation * (1 - separation / 110) * 2;
  }
  fish.cooldown = Math.max(0, fish.cooldown - dt);
  if (pointer.active && fish.cooldown === 0 && Math.hypot(pointer.x - fish.x, pointer.y - fish.y) < 105) {
    fish.flick = 1;
    fish.cooldown = 3.5;
  }
  const target = Math.atan2(ay, ax) + fish.flick * 0.22;
  const turn = Math.atan2(Math.sin(target - fish.angle), Math.cos(target - fish.angle));
  fish.angle += Math.max(-0.8 * dt, Math.min(0.8 * dt, turn));
  fish.flick *= Math.exp(-dt * 2.8);
  const pace = fish.speed * (compact ? 0.7 : 1) * (0.85 + 0.15 * Math.sin(time * 0.4 + fish.phase));
  fish.x = Math.max(margin, Math.min(width - margin, fish.x + Math.cos(fish.angle) * pace * dt));
  fish.y = Math.max(margin, Math.min(height - margin, fish.y + Math.sin(fish.angle) * pace * dt));
  fish.opacity += ((overlaps ? 0.08 : 0.6) - fish.opacity) * Math.min(1, dt * 3);
  fish.wake += dt;
}
