"use client";

import { useRef, useState } from "react";
import {
  DownloadIcon,
  FilePlusIcon,
  FlaskConicalIcon,
  UploadIcon,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmButton } from "@/components/confirm-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import type { GraphController } from "@/hooks/use-graph";

const MAX_FILE_BYTES = 800_000;
const REPLACE_WARNING =
  "Se reemplazará el grafo guardado en SQLite. Guarda un CSV si quieres conservarlo.";

/** Crear, cargar, importar y exportar el grafo completo. */
export function GraphActions({ controller }: { controller: GraphController }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; csv: string } | null>(
    null,
  );
  const hasData = (controller.graph?.nodes.length ?? 0) > 0;
  const disabled = controller.busy || !controller.graph;

  const importCsv = (csv: string) =>
    controller.mutate("/graph/import", "POST", { csv });

  async function readFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      toast.error("El archivo es demasiado grande (máximo 800 KB).");
      return;
    }
    try {
      const bytes = await file.arrayBuffer();
      const csv = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (hasData) setPending({ name: file.name, csv });
      else importCsv(csv);
    } catch {
      toast.error("El archivo no es un CSV de texto en UTF-8.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasData && (
        <ConfirmButton
          variant="outline"
          disabled={disabled}
          title="¿Crear un grafo nuevo?"
          description={REPLACE_WARNING}
          confirmLabel="Crear grafo nuevo"
          onConfirm={() => controller.mutate("/graph/clear", "POST")}
        >
          <FilePlusIcon data-icon="inline-start" />
          Nuevo
        </ConfirmButton>
      )}
      {hasData ? (
        <ConfirmButton
          variant="outline"
          disabled={disabled}
          title="¿Cargar el ejemplo A-F?"
          description={REPLACE_WARNING}
          confirmLabel="Cargar ejemplo"
          onConfirm={() => controller.mutate("/graph/example", "POST")}
        >
          <FlaskConicalIcon data-icon="inline-start" />
          Ejemplo A-F
        </ConfirmButton>
      ) : (
        <Button
          variant="outline"
          disabled={disabled}
          onClick={() => controller.mutate("/graph/example", "POST")}
        >
          <FlaskConicalIcon data-icon="inline-start" />
          Ejemplo A-F
        </Button>
      )}
      <Button
        variant="outline"
        disabled={disabled}
        onClick={() => fileInput.current?.click()}
      >
        <UploadIcon data-icon="inline-start" />
        Cargar CSV
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={readFile}
      />
      {controller.graph && (
        <a
          href="/api/graph/export"
          download="aristas.csv"
          className={buttonVariants({ variant: "outline" })}
        >
          <DownloadIcon data-icon="inline-start" />
          Guardar CSV
        </a>
      )}

      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cargar {pending?.name}?</AlertDialogTitle>
            <AlertDialogDescription>{REPLACE_WARNING}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button
              onClick={() => {
                if (pending) importCsv(pending.csv);
                setPending(null);
              }}
            >
              Cargar CSV
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
