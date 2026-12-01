"use client";

import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GraphNode } from "@/lib/api";

type NodeSelectProps = {
  id: string;
  label: string;
  nodes: GraphNode[];
  value: number | null;
  onChange: (nodeId: number | null) => void;
};

/** Selector de un nodo del grafo. */
export function NodeSelect({
  id,
  label,
  nodes,
  value,
  onChange,
}: NodeSelectProps) {
  const items = nodes.map((node) => ({ value: node.id, label: node.name }));

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder="Elige un nodo" />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
