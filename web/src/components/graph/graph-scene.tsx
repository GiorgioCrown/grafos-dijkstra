"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Grid, Line, OrbitControls } from "@react-three/drei";
import { Mesh, PerspectiveCamera, Vector3 } from "three";

import { computeLayout, Position } from "@/components/graph/layout";
import { TextLabel } from "@/components/graph/text-label";
import { formatWeight, GraphData } from "@/lib/api";

const COLORS = {
  background: "#0a1019",
  gridCell: "#162233",
  gridSection: "#223552",
  node: "#8ea6c8",
  stem: "#36496a",
  edge: "#4a5f82",
  edgeDimmed: "#2b3b58",
  route: "#ffb83d",
  origin: "#4fdcbc",
  traveler: "#fff3d6",
  label: "#eef2f8",
  labelMuted: "#a8b7cc",
  labelBackground: "#101a29",
  labelBorder: "#2d405e",
};

export type GraphSceneProps = {
  graph: GraphData;
  route: string[];
  originName?: string;
  destinationName?: string;
  onPickNode: (nodeId: number) => void;
};

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function useReducedMotion() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(MOTION_QUERY);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(MOTION_QUERY).matches,
    () => false,
  );
}

/** Coloca la cámara para que todo el grafo quepa en la vista. */
function CameraRig({ positions }: { positions: Position[] }) {
  const get = useThree((state) => state.get);
  const controls = useThree((state) => state.controls);
  const size = useThree((state) => state.size);

  useEffect(() => {
    const { camera: current, invalidate } = get();
    const camera = current as PerspectiveCamera;
    const direction = new Vector3(0, 0.84, 0.54).normalize();
    const forward = direction.clone().negate();
    const right = new Vector3().crossVectors(forward, camera.up).normalize();
    const up = new Vector3().crossVectors(right, forward);
    const tanY = Math.tan((camera.fov * Math.PI) / 360);
    const tanX = tanY * (size.width / Math.max(size.height, 1));
    // Distancia mínima para que cada nodo, con margen, entre en pantalla.
    let distance = 10;
    for (const position of positions) {
      const point = new Vector3(...position);
      const depth = point.dot(forward);
      distance = Math.max(
        distance,
        (Math.abs(point.dot(right)) + 1.3) / tanX - depth,
        (Math.abs(point.dot(up)) + 1.5) / tanY - depth,
      );
    }
    camera.position.copy(direction.multiplyScalar(distance));
    camera.far = distance * 6;
    camera.updateProjectionMatrix();
    camera.lookAt(0, 0, 0);
    const orbit = controls as unknown as {
      target: Vector3;
      update: () => void;
    } | null;
    orbit?.target.set(0, 0, 0);
    orbit?.update();
    invalidate();
  }, [controls, get, positions, size]);

  return null;
}

/** Punto de luz que recorre la ruta calculada. */
function RouteTraveler({ points }: { points: Position[] }) {
  const mesh = useRef<Mesh>(null);
  const travelled = useRef(0);
  const vectors = useMemo(
    () => points.map((point) => new Vector3(...point)),
    [points],
  );
  const lengths = useMemo(
    () => vectors.slice(1).map((point, i) => point.distanceTo(vectors[i])),
    [vectors],
  );
  const total = lengths.reduce((sum, length) => sum + length, 0);

  useFrame((_, delta) => {
    if (!mesh.current || total === 0) return;
    travelled.current = (travelled.current + Math.min(delta, 0.1) * 5) % total;
    let remaining = travelled.current;
    let leg = 0;
    while (leg < lengths.length - 1 && remaining > lengths[leg]) {
      remaining -= lengths[leg];
      leg += 1;
    }
    mesh.current.position.lerpVectors(
      vectors[leg],
      vectors[leg + 1],
      Math.min(remaining / lengths[leg], 1),
    );
  });

  return (
    <mesh ref={mesh} position={points[0]}>
      <sphereGeometry args={[0.17, 20, 20]} />
      <meshBasicMaterial color={COLORS.traveler} />
    </mesh>
  );
}

export default function GraphScene({
  graph,
  route,
  originName,
  destinationName,
  onPickNode,
}: GraphSceneProps) {
  const reducedMotion = useReducedMotion();
  // Solo se recalcula si cambian los nodos o las conexiones, no los pesos.
  const topology = JSON.stringify({
    nodes: graph.nodes.map(({ id, name }) => ({ id, name })),
    edges: graph.edges.map(({ origin_id, destination_id }) => ({
      origin_id,
      destination_id,
    })),
  });
  const layout = useMemo(
    () => computeLayout(JSON.parse(topology) as GraphData),
    [topology],
  );
  const positions = useMemo(() => [...layout.values()], [layout]);
  const travelPoints = useMemo(
    () =>
      route.flatMap((name) => {
        const position = layout.get(name);
        return position ? [position] : [];
      }),
    [layout, route],
  );
  const routeLegs = new Set(
    route.slice(1).flatMap((name, i) => [
      JSON.stringify([route[i], name]),
      JSON.stringify([name, route[i]]),
    ]),
  );
  const hasRoute = route.length > 0;
  const showLabels = graph.edges.length <= 80;
  const animate = travelPoints.length > 1;

  return (
    <Canvas
      camera={{ fov: 40, position: [0, 14, 10] }}
      dpr={[1, 2]}
      frameloop={animate && !reducedMotion ? "always" : "demand"}
      aria-label="Grafo en tres dimensiones"
    >
      <color attach="background" args={[COLORS.background]} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[6, 12, 4]} intensity={1.6} />
      <Grid
        infiniteGrid
        cellSize={1}
        sectionSize={5}
        cellColor={COLORS.gridCell}
        sectionColor={COLORS.gridSection}
        fadeDistance={90}
        fadeStrength={2}
      />

      {graph.edges.map((edge) => {
        const start = layout.get(edge.origin);
        const end = layout.get(edge.destination);
        if (!start || !end) return null;
        const onRoute = routeLegs.has(
          JSON.stringify([edge.origin, edge.destination]),
        );
        // La etiqueta se desplaza según la arista para evitar cruces.
        const fraction = [0.5, 0.4, 0.6][edge.id % 3];
        const labelPosition = start.map(
          (value, axis) => value + (end[axis] - value) * fraction,
        ) as Position;
        const idleColor = hasRoute ? COLORS.edgeDimmed : COLORS.edge;
        return (
          <group key={edge.id}>
            <Line
              points={[start, end]}
              color={onRoute ? COLORS.route : idleColor}
              lineWidth={onRoute ? 5 : 1.8}
            />
            {showLabels && (
              <TextLabel
                text={formatWeight(edge.weight)}
                position={labelPosition}
                color={onRoute ? COLORS.route : COLORS.labelMuted}
                borderColor={onRoute ? COLORS.route : COLORS.labelBorder}
                backgroundColor={COLORS.labelBackground}
                fontSize={12}
                order={10}
              />
            )}
          </group>
        );
      })}

      {graph.nodes.map((node) => {
        const position = layout.get(node.name);
        if (!position) return null;
        const isOrigin = node.name === originName;
        const isDestination = node.name === destinationName;
        const highlighted =
          isOrigin || isDestination || route.includes(node.name);
        let color = highlighted ? COLORS.route : COLORS.node;
        if (isOrigin) color = COLORS.origin;
        let accent: string | undefined;
        if (isDestination) accent = COLORS.route;
        if (isOrigin) accent = COLORS.origin;
        const pick = (event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          // Un arrastre para girar la cámara no cuenta como clic.
          if (event.delta < 6) onPickNode(node.id);
        };
        return (
          <group key={node.id}>
            <Line
              points={[[position[0], 0, position[2]], position]}
              color={COLORS.stem}
              lineWidth={1.5}
            />
            <mesh
              position={position}
              onClick={pick}
              onPointerOver={() => (document.body.style.cursor = "pointer")}
              onPointerOut={() => (document.body.style.cursor = "")}
            >
              <sphereGeometry args={[0.38, 32, 32]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={highlighted ? 0.45 : 0.1}
                roughness={0.4}
              />
            </mesh>
            <TextLabel
              text={node.name}
              position={[position[0], position[1] + 0.4, position[2]]}
              color={accent ?? COLORS.label}
              borderColor={accent ?? COLORS.labelBorder}
              backgroundColor={COLORS.labelBackground}
              fontSize={14}
              order={20}
              lift={0.75}
              onClick={pick}
            />
          </group>
        );
      })}

      {animate && !reducedMotion && (
        <RouteTraveler key={route.join("\n")} points={travelPoints} />
      )}
      <OrbitControls
        makeDefault
        maxPolarAngle={Math.PI / 2.15}
        minDistance={5}
      />
      <CameraRig positions={positions} />
    </Canvas>
  );
}
