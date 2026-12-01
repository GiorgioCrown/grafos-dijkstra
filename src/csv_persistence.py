"""Guardar y cargar el grafo en un archivo CSV.

Cumple RF-05 (guardar y cargar CSV) y la parte de archivos de RF-06.
Formato: columnas ``origen,destino,peso``. Un nodo sin aristas se guarda
con destino y peso vacíos (por ejemplo ``G,,``) para no perderlo.
"""

import csv
import io
from pathlib import Path

from src.graph import Graph, GraphError

HEADER = ["origen", "destino", "peso"]


def graph_to_text(graph: Graph) -> str:
    """Convierte el grafo en el texto de un CSV."""
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(HEADER)
    connected = set()  # nodos que ya aparecen dentro de alguna arista
    for edge in graph.edges:
        writer.writerow([edge.origin, edge.destination, edge.weight])
        connected.update([edge.origin, edge.destination])
    for node in graph.nodes:
        if node.name not in connected:
            writer.writerow([node.name, "", ""])  # nodo aislado
    return buffer.getvalue()


def graph_from_text(text: str) -> Graph:
    """Construye un grafo a partir del texto de un CSV.

    Lanza GraphError si el archivo está vacío, tiene otro encabezado o
    alguna fila tiene datos incorrectos (indica el número de línea).
    """
    try:
        rows = list(csv.reader(io.StringIO(text)))
    except csv.Error:
        raise GraphError("El archivo no tiene un formato CSV válido.")
    if not rows:
        raise GraphError("El archivo CSV está vacío.")
    if [column.strip().lower() for column in rows[0]] != HEADER:
        raise GraphError(
            "Formato inválido: la primera línea debe ser "
            "'origen,destino,peso'."
        )

    graph = Graph()
    for line_number, row in enumerate(rows[1:], start=2):
        if not any(value.strip() for value in row):
            continue  # línea en blanco
        if len(row) != 3:
            raise GraphError(
                f"Línea {line_number}: se esperaban 3 columnas "
                f"y hay {len(row)}."
            )
        origin, destination, weight = (value.strip() for value in row)
        try:
            _add_node_if_missing(graph, origin)
            if destination or weight:  # si ambos están vacíos es un nodo
                _add_node_if_missing(graph, destination)
                graph.add_edge(origin, destination, weight)
        except GraphError as error:
            raise GraphError(f"Línea {line_number}: {error}")
    return graph


def save_graph(graph: Graph, file_path: str) -> None:
    """Guarda el grafo en un archivo CSV."""
    if not str(file_path).strip():
        raise GraphError("La ruta del archivo está vacía.")
    try:
        Path(file_path).write_text(
            graph_to_text(graph), encoding="utf-8", newline=""
        )
    except OSError:
        raise GraphError(f"No se pudo guardar el archivo '{file_path}'.")


def load_graph(file_path: str) -> Graph:
    """Carga un grafo desde un archivo CSV."""
    if not str(file_path).strip():
        raise GraphError("La ruta del archivo está vacía.")
    try:
        # utf-8-sig también acepta los CSV que guarda Excel.
        text = Path(file_path).read_text(encoding="utf-8-sig")
    except FileNotFoundError:
        raise GraphError(f"Archivo no encontrado: '{file_path}'.")
    except UnicodeDecodeError:
        raise GraphError("El archivo no es un CSV de texto en UTF-8.")
    except OSError:
        raise GraphError(f"No se pudo leer el archivo '{file_path}'.")
    return graph_from_text(text)


def _add_node_if_missing(graph: Graph, name: str) -> None:
    """Agrega el nodo solo si todavía no está en el grafo."""
    if not graph.has_node(name):
        graph.add_node(name)
