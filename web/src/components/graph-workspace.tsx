"use client";

import { useState } from "react";
import { PlugZapIcon, WaypointsIcon } from "lucide-react";

import { EdgesPanel } from "@/components/edges-panel";
import { GraphActions } from "@/components/graph-actions";
import { GraphView } from "@/components/graph/graph-view";
import { NodesPanel } from "@/components/nodes-panel";
import { RoutePanel } from "@/components/route-panel";
import { RouteSummary } from "@/components/route-summary";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGraph } from "@/hooks/use-graph";

const VIEW_CLASS = "relative h-[60dvh] flex-none lg:h-auto lg:flex-1";
const NO_ROUTE: string[] = [];

export function GraphWorkspace() {
  const controller = useGraph();
  const { graph, route, loadError, revision } = controller;
  const [selection, setSelection] = useState<{
    origin: number | null;
    destination: number | null;
  }>({ origin: null, destination: null });
  const [tab, setTab] = useState("route");

  const findNode = (id: number | null) =>
    graph?.nodes.find((node) => node.id === id);
  const originNode = findNode(selection.origin);
  const destinationNode = findNode(selection.destination);
  const originId = originNode?.id ?? null;
  const destinationId = destinationNode?.id ?? null;

  function select(origin: number | null, destination: number | null) {
    controller.clearRoute();
    setSelection({ origin, destination });
  }

  /** Primer clic: origen. Segundo: destino. Tercero: empieza de nuevo. */
  function pickNode(nodeId: number) {
    setTab("route");
    if (originId === null || destinationId !== null) select(nodeId, null);
    else if (nodeId !== originId) select(originId, nodeId);
  }

  const imageQuery = new URLSearchParams({ v: String(revision) });
  if (route) {
    imageQuery.set("origin", route.path[0]);
    imageQuery.set("destination", route.path[route.path.length - 1]);
  }

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3">
        <div className="flex items-center gap-2.5">
          <WaypointsIcon className="size-5 text-route" aria-hidden />
          <h1 className="text-base font-semibold">Grafos y Dijkstra</h1>
        </div>
        <GraphActions controller={controller} />
      </header>

      {!graph ? (
        <main className="grid flex-1 place-items-center p-6">
          {loadError ? (
            <Empty role="alert">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PlugZapIcon />
                </EmptyMedia>
                <EmptyTitle>No se pudo cargar el grafo</EmptyTitle>
                <EmptyDescription>{loadError}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button onClick={controller.refresh}>Reintentar</Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Spinner className="size-6" aria-label="Cargando el grafo" />
          )}
        </main>
      ) : (
        <div className="flex flex-1 flex-col-reverse lg:min-h-0 lg:flex-row">
          <aside className="border-t bg-card p-4 lg:w-88 lg:shrink-0 lg:overflow-y-auto lg:border-t-0 lg:border-r">
            <Tabs value={tab} onValueChange={setTab} className="gap-4">
              <TabsList className="w-full">
                <TabsTrigger value="route">Ruta</TabsTrigger>
                <TabsTrigger value="nodes">Nodos</TabsTrigger>
                <TabsTrigger value="edges">Aristas</TabsTrigger>
              </TabsList>
              <TabsContent value="route">
                <RoutePanel
                  controller={controller}
                  nodes={graph.nodes}
                  originId={originId}
                  destinationId={destinationId}
                  onSelect={select}
                />
              </TabsContent>
              <TabsContent value="nodes">
                <NodesPanel controller={controller} nodes={graph.nodes} />
              </TabsContent>
              <TabsContent value="edges">
                <EdgesPanel controller={controller} graph={graph} />
              </TabsContent>
            </Tabs>
          </aside>

          <main className="flex min-w-0 flex-1 flex-col lg:min-h-0">
            {graph.nodes.length === 0 ? (
              <Empty className="min-h-80">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <WaypointsIcon />
                  </EmptyMedia>
                  <EmptyTitle>El grafo está vacío</EmptyTitle>
                  <EmptyDescription>
                    Agrega nodos en la pestaña Nodos, carga un archivo CSV o
                    empieza con el ejemplo.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    disabled={controller.busy}
                    onClick={() =>
                      controller.mutate("/graph/example", "POST")
                    }
                  >
                    Cargar ejemplo A-F
                  </Button>
                </EmptyContent>
              </Empty>
            ) : (
              <Tabs defaultValue="3d" className="min-h-0 flex-1 gap-0">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                  <TabsList>
                    <TabsTrigger value="3d">Vista 3D</TabsTrigger>
                    <TabsTrigger value="matplotlib">Matplotlib</TabsTrigger>
                  </TabsList>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {graph.nodes.length} nodos · {graph.edges.length} aristas
                  </p>
                </div>
                <TabsContent value="3d" className={VIEW_CLASS}>
                  <div className="absolute inset-0">
                    <GraphView
                      graph={graph}
                      route={route?.path ?? NO_ROUTE}
                      originName={originNode?.name}
                      destinationName={destinationNode?.name}
                      onPickNode={pickNode}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="matplotlib" className={VIEW_CLASS}>
                  {/* La imagen la genera Python en cada petición. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/graph/image?${imageQuery}`}
                    alt="Grafo con sus nodos, aristas y pesos, dibujado con Matplotlib"
                    className="absolute inset-0 size-full object-contain p-4"
                  />
                </TabsContent>
              </Tabs>
            )}
            {route && (
              <RouteSummary
                route={route}
                edges={graph.edges}
                onClose={controller.clearRoute}
              />
            )}
          </main>
        </div>
      )}
    </div>
  );
}
