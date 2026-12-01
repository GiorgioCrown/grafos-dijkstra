"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { GraphData, PathResult, request } from "@/lib/api";

/** Estado del grafo guardado en SQLite y de la última ruta calculada. */
export function useGraph() {
  const [graph, setGraph] = useState<GraphData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [route, setRoute] = useState<PathResult | null>(null);
  const [routeError, setRouteError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setGraph(await request<GraphData>("/graph"));
      setLoadError("");
      setRevision((value) => value + 1);
    } catch (error) {
      setLoadError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    request<GraphData>("/graph")
      .then((data) => active && setGraph(data))
      .catch((error: Error) => active && setLoadError(error.message));
    return () => {
      active = false;
    };
  }, []);

  const clearRoute = useCallback(() => {
    setRoute(null);
    setRouteError("");
  }, []);

  /** Envía un cambio y recarga el grafo. Devuelve true si tuvo éxito. */
  const mutate = useCallback(
    async (
      path: string,
      method: "POST" | "PUT" | "DELETE",
      body?: object,
    ) => {
      setBusy(true);
      try {
        const { message } = await request<{ message: string }>(
          path,
          method,
          body,
        );
        // Cualquier cambio deja obsoleta la ruta calculada.
        clearRoute();
        await refresh();
        toast.success(message);
        return true;
      } catch (error) {
        toast.error((error as Error).message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [clearRoute, refresh],
  );

  const findRoute = useCallback(
    async (origin: string, destination: string) => {
      setBusy(true);
      clearRoute();
      try {
        const result = await request<PathResult>("/path", "POST", {
          origin,
          destination,
        });
        setRoute(result);
        toast.success("Ruta más corta calculada.");
      } catch (error) {
        setRouteError((error as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [clearRoute],
  );

  return {
    graph,
    loadError,
    busy,
    revision,
    route,
    routeError,
    refresh,
    mutate,
    findRoute,
    clearRoute,
    setRouteError,
  };
}

export type GraphController = ReturnType<typeof useGraph>;
