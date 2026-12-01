/** Cliente del backend en Python. */

export type GraphNode = { id: number; name: string };

export type GraphEdge = {
  id: number;
  origin_id: number;
  destination_id: number;
  origin: string;
  destination: string;
  weight: number;
};

export type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] };

export type PathResult = {
  path: string[];
  distance: number;
};

const OFFLINE_MESSAGE =
  "No hay conexión con el backend. Inícialo con: python app.py";

export async function request<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: object,
): Promise<T> {
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(`/api${path}`, {
      method,
      cache: "no-store",
      headers:
        method === "GET" ? undefined : { "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    });
    data = await response.json();
  } catch {
    throw new Error(OFFLINE_MESSAGE);
  }
  if (!response.ok) {
    throw new Error((data as { error?: string }).error ?? OFFLINE_MESSAGE);
  }
  return data as T;
}

export function formatWeight(weight: number): string {
  return String(Number(weight.toPrecision(10)));
}
