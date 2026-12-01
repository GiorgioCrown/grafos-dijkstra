"""Migra un archivo CSV a la base de datos SQLite (RF-12).

Uso:  python migrate_csv.py [archivo.csv]
Sin argumento usa data/aristas.csv. Reemplaza el contenido de grafos.db.
"""

import sys

from src.database import EXAMPLE_CSV_PATH, GraphRepository
from src.graph import GraphError


def main() -> None:
    """Lee el CSV indicado y lo guarda en SQLite."""
    csv_path = sys.argv[1] if len(sys.argv) > 1 else EXAMPLE_CSV_PATH
    try:
        nodes, edges = GraphRepository().migrate_from_csv(csv_path)
    except GraphError as error:
        print(f"Error en la migración: {error}")
        return
    print(f"Migración completa: {nodes} nodos y {edges} aristas.")


if __name__ == "__main__":
    main()
