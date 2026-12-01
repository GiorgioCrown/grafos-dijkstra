"use client";

import dynamic from "next/dynamic";
import { Component, useState } from "react";
import { FocusIcon } from "lucide-react";

import type { GraphSceneProps } from "@/components/graph/graph-scene";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

const GraphScene = dynamic(() => import("@/components/graph/graph-scene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <Spinner className="size-6" aria-label="Cargando vista 3D" />
    </div>
  ),
});

/** Si el navegador no tiene WebGL, se ofrece la vista de Matplotlib. */
class SceneBoundary extends Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <p className="grid h-full place-items-center p-6 text-center text-muted-foreground">
          No se pudo iniciar la vista 3D en este navegador. Usa la vista
          Matplotlib.
        </p>
      );
    }
    return this.props.children;
  }
}

export function GraphView(props: GraphSceneProps) {
  // Cambiar la clave vuelve a montar la escena y recentra la cámara.
  const [view, setView] = useState(0);

  return (
    <div className="relative isolate h-full">
      <SceneBoundary>
        <GraphScene key={view} {...props} />
      </SceneBoundary>
      <p className="pointer-events-none absolute bottom-3 left-3 z-30 hidden text-xs text-muted-foreground md:block">
        Arrastra para girar · rueda para acercar · clic en un nodo para elegirlo
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="absolute right-3 bottom-3 z-30"
        onClick={() => setView((value) => value + 1)}
      >
        <FocusIcon data-icon="inline-start" />
        Centrar
      </Button>
    </div>
  );
}
