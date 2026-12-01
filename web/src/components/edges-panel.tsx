"use client";

import { useState } from "react";
import {
  CheckIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmButton } from "@/components/confirm-button";
import { NodeSelect } from "@/components/node-select";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { GraphController } from "@/hooks/use-graph";
import { formatWeight, GraphData } from "@/lib/api";

type EdgesPanelProps = { controller: GraphController; graph: GraphData };

/** Alta, listado, cambio de peso y baja de aristas. */
export function EdgesPanel({ controller, graph }: EdgesPanelProps) {
  const [originId, setOriginId] = useState<number | null>(null);
  const [destinationId, setDestinationId] = useState<number | null>(null);
  const [weight, setWeight] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newWeight, setNewWeight] = useState("");

  const stillExists = (id: number | null) =>
    graph.nodes.some((node) => node.id === id) ? id : null;
  const origin = stillExists(originId);
  const destination = stillExists(destinationId);

  async function addEdge(event: React.FormEvent) {
    event.preventDefault();
    if (origin === null || destination === null) {
      toast.error("Selecciona los dos nodos que une la arista.");
      return;
    }
    const body = { origin_id: origin, destination_id: destination, weight };
    if (await controller.mutate("/edges", "POST", body)) {
      setWeight("");
    }
  }

  async function changeWeight(event: React.FormEvent) {
    event.preventDefault();
    const body = { weight: newWeight };
    if (await controller.mutate(`/edges/${editingId}`, "PUT", body)) {
      setEditingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={addEdge}>
        <FieldGroup className="gap-4">
          <div className="grid grid-cols-2 gap-2">
            <NodeSelect
              id="edge-origin"
              label="Desde"
              nodes={graph.nodes}
              value={origin}
              onChange={setOriginId}
            />
            <NodeSelect
              id="edge-destination"
              label="Hasta"
              nodes={graph.nodes}
              value={destination}
              onChange={setDestinationId}
            />
          </div>
          <Field>
            <FieldLabel htmlFor="edge-weight">Peso (mayor que cero)</FieldLabel>
            <div className="flex gap-2">
              <Input
                id="edge-weight"
                inputMode="decimal"
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                placeholder="Ej. 4 o 2.5"
                autoComplete="off"
              />
              <Button type="submit" disabled={controller.busy}>
                <PlusIcon data-icon="inline-start" />
                Agregar
              </Button>
            </div>
          </Field>
        </FieldGroup>
      </form>

      <h2 className="font-medium">Aristas ({graph.edges.length})</h2>
      {graph.edges.length === 0 && (
        <p className="text-muted-foreground">Todavía no hay aristas.</p>
      )}
      <ul className="-mt-2 divide-y">
        {graph.edges.map((edge) => {
          const label = `${edge.origin} – ${edge.destination}`;
          return (
            <li key={edge.id} className="flex items-center gap-1 py-1.5">
              <span className="min-w-0 flex-1 truncate">{label}</span>
              {editingId === edge.id ? (
                <form onSubmit={changeWeight} className="flex gap-1">
                  <Input
                    autoFocus
                    className="w-20"
                    inputMode="decimal"
                    aria-label={`Peso nuevo de ${label}`}
                    value={newWeight}
                    onChange={(event) => setNewWeight(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setEditingId(null);
                    }}
                  />
                  <Button type="submit" size="icon" aria-label="Guardar peso">
                    <CheckIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Cancelar"
                    onClick={() => setEditingId(null)}
                  >
                    <XIcon />
                  </Button>
                </form>
              ) : (
                <>
                  <span className="px-2 tabular-nums">
                    {formatWeight(edge.weight)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Cambiar peso de ${label}`}
                    onClick={() => {
                      setEditingId(edge.id);
                      setNewWeight(formatWeight(edge.weight));
                    }}
                  >
                    <PencilIcon />
                  </Button>
                  <ConfirmButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Eliminar ${label}`}
                    title={`¿Eliminar la arista ${label}?`}
                    description="Los nodos se conservan."
                    confirmLabel="Eliminar arista"
                    onConfirm={() =>
                      controller.mutate(`/edges/${edge.id}`, "DELETE")
                    }
                  >
                    <Trash2Icon />
                  </ConfirmButton>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
