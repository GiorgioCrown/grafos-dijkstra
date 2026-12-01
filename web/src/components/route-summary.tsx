"use client";

import { ChevronRightIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatWeight, GraphEdge, PathResult } from "@/lib/api";
import { cn } from "@/lib/utils";

type RouteSummaryProps = {
  route: PathResult;
  edges: GraphEdge[];
  onClose: () => void;
};

/** Ruta completa, nodo por nodo, con el costo de cada tramo y el total. */
export function RouteSummary({ route, edges, onClose }: RouteSummaryProps) {
  const legWeight = (from: string, to: string) =>
    edges.find(
      (edge) =>
        (edge.origin === from && edge.destination === to) ||
        (edge.origin === to && edge.destination === from),
    )?.weight;

  return (
    <section
      aria-label="Resultado de Dijkstra"
      aria-live="polite"
      className="animate-in border-t bg-card px-4 py-3 duration-200 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-sm text-muted-foreground">
          Distancia total{" "}
          <strong className="ml-1 text-2xl font-semibold text-route tabular-nums">
            {formatWeight(route.distance)}
          </strong>
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Quitar ruta"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
      <p className="sr-only">Ruta: {route.path.join(" - ")}</p>
      <ol className="mt-1 flex max-h-28 flex-wrap items-center gap-y-2 overflow-y-auto">
        {route.path.map((name, index) => {
          const next = route.path[index + 1];
          const isLast = next === undefined;
          const weight = isLast ? undefined : legWeight(name, next);
          return (
            <li key={name} className="flex items-center">
              <span
                className={cn(
                  "rounded-md border px-2.5 py-1 font-medium",
                  index === 0 && "border-origin text-origin",
                  isLast &&
                    index > 0 &&
                    "border-route bg-route text-primary-foreground",
                )}
              >
                {name}
              </span>
              {weight !== undefined && (
                <span className="flex items-center px-1 text-xs text-muted-foreground tabular-nums">
                  <span className="px-0.5">+{formatWeight(weight)}</span>
                  <ChevronRightIcon className="size-3.5" aria-hidden />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
