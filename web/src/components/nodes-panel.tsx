"use client";

import { useState } from "react";
import {
  CheckIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import { ConfirmButton } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { GraphController } from "@/hooks/use-graph";
import type { GraphNode } from "@/lib/api";

type NodesPanelProps = { controller: GraphController; nodes: GraphNode[] };

/** Alta, listado, cambio de nombre y baja de nodos. */
export function NodesPanel({ controller, nodes }: NodesPanelProps) {
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newName, setNewName] = useState("");

  async function addNode(event: React.FormEvent) {
    event.preventDefault();
    if (await controller.mutate("/nodes", "POST", { name })) {
      setName("");
    }
  }

  async function renameNode(event: React.FormEvent) {
    event.preventDefault();
    const body = { name: newName };
    if (await controller.mutate(`/nodes/${editingId}`, "PUT", body)) {
      setEditingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={addNode}>
        <Field>
          <FieldLabel htmlFor="node-name">Nombre del nodo nuevo</FieldLabel>
          <div className="flex gap-2">
            <Input
              id="node-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ej. G"
              autoComplete="off"
            />
            <Button type="submit" disabled={controller.busy}>
              <PlusIcon data-icon="inline-start" />
              Agregar
            </Button>
          </div>
        </Field>
      </form>

      <h2 className="font-medium">Nodos ({nodes.length})</h2>
      {nodes.length === 0 && (
        <p className="text-muted-foreground">Todavía no hay nodos.</p>
      )}
      <ul className="-mt-2 divide-y">
        {nodes.map((node) => (
          <li key={node.id} className="py-1.5">
            {editingId === node.id ? (
              <form onSubmit={renameNode} className="flex gap-1">
                <Input
                  autoFocus
                  aria-label={`Nombre nuevo para ${node.name}`}
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setEditingId(null);
                  }}
                />
                <Button type="submit" size="icon" aria-label="Guardar nombre">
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
              <div className="flex items-center gap-1">
                <span className="flex-1 truncate">{node.name}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Renombrar ${node.name}`}
                  onClick={() => {
                    setEditingId(node.id);
                    setNewName(node.name);
                  }}
                >
                  <PencilIcon />
                </Button>
                <ConfirmButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Eliminar ${node.name}`}
                  title={`¿Eliminar el nodo ${node.name}?`}
                  description="También se eliminarán todas sus aristas."
                  confirmLabel="Eliminar nodo"
                  onConfirm={() =>
                    controller.mutate(`/nodes/${node.id}`, "DELETE")
                  }
                >
                  <Trash2Icon />
                </ConfirmButton>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
