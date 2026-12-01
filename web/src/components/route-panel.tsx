"use client";

import { ArrowLeftRightIcon, RouteIcon, TriangleAlertIcon } from "lucide-react";

import { NodeSelect } from "@/components/node-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import type { GraphController } from "@/hooks/use-graph";
import type { GraphNode } from "@/lib/api";

type RoutePanelProps = {
  controller: GraphController;
  nodes: GraphNode[];
  originId: number | null;
  destinationId: number | null;
  onSelect: (originId: number | null, destinationId: number | null) => void;
};

/** Formulario de origen y destino para ejecutar Dijkstra. */
export function RoutePanel({
  controller,
  nodes,
  originId,
  destinationId,
  onSelect,
}: RoutePanelProps) {
  const nameOf = (id: number | null) =>
    nodes.find((node) => node.id === id)?.name;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const origin = nameOf(originId);
    const destination = nameOf(destinationId);
    if (!origin || !destination) {
      controller.clearRoute();
      controller.setRouteError("Selecciona el nodo de origen y el de destino.");
      return;
    }
    controller.findRoute(origin, destination);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-muted-foreground">
        Elige dos nodos aquí o haz clic sobre ellos en el grafo.
      </p>
      <FieldGroup>
        <NodeSelect
          id="route-origin"
          label="Origen"
          nodes={nodes}
          value={originId}
          onChange={(id) => onSelect(id, destinationId)}
        />
        <NodeSelect
          id="route-destination"
          label="Destino"
          nodes={nodes}
          value={destinationId}
          onChange={(id) => onSelect(originId, id)}
        />
      </FieldGroup>
      <div className="flex gap-2">
        <Button
          type="submit"
          size="lg"
          className="flex-1"
          disabled={controller.busy}
        >
          <RouteIcon data-icon="inline-start" />
          Calcular ruta más corta
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Intercambiar origen y destino"
          title="Intercambiar origen y destino"
          onClick={() => onSelect(destinationId, originId)}
        >
          <ArrowLeftRightIcon />
        </Button>
      </div>
      {controller.routeError && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>No se pudo calcular la ruta</AlertTitle>
          <AlertDescription>{controller.routeError}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}
