import type { GraphData } from "@/lib/api";

export type Position = [number, number, number];

type Point = { x: number; z: number };

const ITERATIONS = 320;
const SPACING = 3.4;
const NODE_HEIGHT = 0.55;
const GRAVITY = 0.2;

/**
 * Coloca los nodos conectados con un modelo de fuerzas y los aislados en
 * filas debajo. Es determinista: el mismo grafo siempre se dibuja igual.
 */
export function computeLayout(graph: GraphData): Map<string, Position> {
  const linkedIds = new Set(
    graph.edges.flatMap((edge) => [edge.origin_id, edge.destination_id]),
  );
  const linked = graph.nodes.filter((node) => linkedIds.has(node.id));
  const isolated = graph.nodes.filter((node) => !linkedIds.has(node.id));
  const indexById = new Map(linked.map((node, index) => [node.id, index]));
  const points = simulate(
    linked.length,
    graph.edges.map((edge) => [
      indexById.get(edge.origin_id)!,
      indexById.get(edge.destination_id)!,
    ]),
  );
  alignWithScreen(points);

  const columns = Math.max(Math.ceil(Math.sqrt(isolated.length) * 2), 1);
  const bottom = points.length
    ? Math.max(...points.map((point) => point.z)) + SPACING
    : 0;
  isolated.forEach((_, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, isolated.length - row * columns);
    points.push({
      x: ((index % columns) - (inRow - 1) / 2) * SPACING,
      z: bottom + row * SPACING,
    });
  });
  center(points);

  return new Map(
    [...linked, ...isolated].map((node, index) => [
      node.name,
      [points[index].x, NODE_HEIGHT, points[index].z] as Position,
    ]),
  );
}

/** Distribución por fuerzas (Fruchterman-Reingold) sobre un plano. */
function simulate(count: number, links: number[][]): Point[] {
  const points = Array.from({ length: count }, (_, index) => {
    const angle = Math.PI - (2 * Math.PI * index) / count;
    const radius = SPACING * Math.sqrt(count) * 0.6;
    return { x: radius * Math.cos(angle), z: -radius * Math.sin(angle) };
  });

  // En grafos muy grandes se reducen las iteraciones para no bloquear.
  const iterations = count > 150 ? 80 : ITERATIONS;
  for (let step = 0; step < iterations; step += 1) {
    const forces = points.map(() => ({ x: 0, z: 0 }));
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const dx = points[i].x - points[j].x;
        const dz = points[i].z - points[j].z;
        const squared = Math.max(dx * dx + dz * dz, 0.01);
        const push = (SPACING * SPACING) / squared;
        forces[i].x += dx * push;
        forces[i].z += dz * push;
        forces[j].x -= dx * push;
        forces[j].z -= dz * push;
      }
    }
    for (const [a, b] of links) {
      const dx = points[a].x - points[b].x;
      const dz = points[a].z - points[b].z;
      const pull = Math.hypot(dx, dz) / SPACING;
      forces[a].x -= dx * pull;
      forces[a].z -= dz * pull;
      forces[b].x += dx * pull;
      forces[b].z += dz * pull;
    }
    const limit = SPACING * 0.5 * (1 - step / iterations) + 0.01;
    points.forEach((point, i) => {
      // La atracción al centro evita que los grupos separados se alejen.
      const x = forces[i].x - point.x * GRAVITY;
      const z = forces[i].z - point.z * GRAVITY;
      const length = Math.hypot(x, z) || 1;
      const move = Math.min(length, limit);
      point.x += (x / length) * move;
      point.z += (z / length) * move;
    });
  }
  return points;
}

/** Gira el dibujo para que su lado más largo quede horizontal. */
function alignWithScreen(points: Point[]) {
  if (points.length === 0) return;
  center(points);
  const mean = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const meanX = mean(points.map((point) => point.x));
  const meanZ = mean(points.map((point) => point.z));
  const xx = mean(points.map((point) => (point.x - meanX) ** 2));
  const zz = mean(points.map((point) => (point.z - meanZ) ** 2));
  const xz = mean(points.map((p) => (p.x - meanX) * (p.z - meanZ)));
  const angle = 0.5 * Math.atan2(2 * xz, xx - zz);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const point of points) {
    const x = point.x - meanX;
    const z = point.z - meanZ;
    point.x = x * cos + z * sin;
    point.z = z * cos - x * sin;
  }
  center(points);
}

/** Centra el dibujo en el origen de la escena. */
function center(points: Point[]) {
  if (points.length === 0) return;
  for (const axis of ["x", "z"] as const) {
    const values = points.map((point) => point[axis]);
    const middle = (Math.min(...values) + Math.max(...values)) / 2;
    for (const point of points) point[axis] -= middle;
  }
}
