"""Repository SQLite: esquema, CRUD, transacciones y migración.

Cumple RF-10 (tablas con claves primarias y foráneas), RF-11 (CRUD de
nodos y aristas) y RF-12 (migrar el CSV y leer el grafo desde la base).

Reglas que sigue todo este archivo:
- Todo SQL con datos del usuario usa ``?`` (nunca se concatena texto).
- Cada operación va dentro de ``transaction()``: commit si sale bien,
  rollback si hay error.
- Aquí no hay interfaz: solo guarda y lee datos.
"""

import sqlite3
from contextlib import contextmanager
from pathlib import Path

from src import csv_persistence
from src.graph import Graph, GraphError, validate_name, validate_weight

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATABASE_PATH = PROJECT_ROOT / "grafos.db"
EXAMPLE_CSV_PATH = PROJECT_ROOT / "data" / "aristas.csv"

# Dos tablas. aristas apunta a nodos con claves foráneas (FOREIGN KEY);
# ON DELETE CASCADE borra las aristas de un nodo cuando se borra el nodo.
SCHEMA = """
CREATE TABLE IF NOT EXISTS nodos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS aristas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    origen_id INTEGER NOT NULL,
    destino_id INTEGER NOT NULL,
    peso REAL NOT NULL CHECK (peso > 0),
    CHECK (origen_id <> destino_id),
    FOREIGN KEY (origen_id) REFERENCES nodos (id) ON DELETE CASCADE,
    FOREIGN KEY (destino_id) REFERENCES nodos (id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS aristas_par_unico
ON aristas (min(origen_id, destino_id), max(origen_id, destino_id));
"""

# Los AS dan a las columnas los nombres que usa la interfaz web.
SELECT_NODES = "SELECT id, nombre AS name FROM nodos"
SELECT_EDGES = """
SELECT aristas.id, origen_id AS origin_id, destino_id AS destination_id,
       origen.nombre AS origin, destino.nombre AS destination,
       peso AS weight
FROM aristas
JOIN nodos AS origen ON origen.id = aristas.origen_id
JOIN nodos AS destino ON destino.id = aristas.destino_id
"""


class GraphRepository:
    """Lee y escribe nodos y aristas en un archivo SQLite."""

    def __init__(self, database_path: str | Path = DEFAULT_DATABASE_PATH):
        """Abre la base y crea las tablas si todavía no existen."""
        self.database_path = Path(database_path)
        with self.transaction() as db:
            db.executescript(SCHEMA)

    @contextmanager
    def transaction(self):
        """Abre una conexión: commit si todo sale bien, rollback si no."""
        db = sqlite3.connect(self.database_path)
        db.row_factory = sqlite3.Row  # permite leer columnas por nombre
        db.execute("PRAGMA foreign_keys = ON")  # SQLite lo trae apagado
        try:
            yield db
            db.commit()
        except sqlite3.IntegrityError:
            db.rollback()
            raise GraphError(
                "Ese nodo o esa arista ya existe, o usa un nodo que "
                "no existe."
            )
        except sqlite3.Error as error:
            db.rollback()
            raise GraphError(f"Error en la base de datos: {error}")
        except Exception:
            db.rollback()
            raise  # otros errores (como GraphError) siguen su camino
        finally:
            db.close()

    # ---------- CRUD de nodos ----------

    def create_node(self, name: str) -> None:
        """Agrega un nodo."""
        name = validate_name(name)
        with self.transaction() as db:
            db.execute("INSERT INTO nodos (nombre) VALUES (?)", (name,))

    def find_node(self, name: str) -> dict:
        """Busca un nodo por su nombre. Lanza GraphError si no existe."""
        name = validate_name(name)
        with self.transaction() as db:
            row = db.execute(
                SELECT_NODES + " WHERE nombre = ?", (name,)
            ).fetchone()
        if row is None:
            raise GraphError(f"El nodo '{name}' no existe.")
        return dict(row)

    def list_nodes(self) -> list[dict]:
        """Devuelve todos los nodos."""
        with self.transaction() as db:
            rows = db.execute(SELECT_NODES + " ORDER BY id").fetchall()
        return [dict(row) for row in rows]

    def update_node(self, node_id: int, new_name: str) -> None:
        """Cambia el nombre de un nodo."""
        new_name = validate_name(new_name)
        with self.transaction() as db:
            cursor = db.execute(
                "UPDATE nodos SET nombre = ? WHERE id = ?", (new_name, node_id)
            )
            self._require_changed(cursor, "El nodo")

    def delete_node(self, node_id: int) -> None:
        """Elimina un nodo y (por el CASCADE) sus aristas."""
        with self.transaction() as db:
            cursor = db.execute("DELETE FROM nodos WHERE id = ?", (node_id,))
            self._require_changed(cursor, "El nodo")

    # ---------- CRUD de aristas ----------

    def create_edge(self, origin_id: int, destination_id: int, weight) -> None:
        """Agrega una arista entre dos nodos (por su id)."""
        weight = validate_weight(weight)
        if origin_id == destination_id:
            raise GraphError("Una arista debe unir dos nodos diferentes.")
        with self.transaction() as db:
            db.execute(
                "INSERT INTO aristas (origen_id, destino_id, peso) "
                "VALUES (?, ?, ?)",
                (origin_id, destination_id, weight),
            )

    def list_edges(self) -> list[dict]:
        """Devuelve todas las aristas con los nombres de sus nodos."""
        with self.transaction() as db:
            rows = db.execute(SELECT_EDGES + " ORDER BY aristas.id")
            return [dict(row) for row in rows.fetchall()]

    def update_edge(self, edge_id: int, weight) -> None:
        """Cambia el peso de una arista."""
        weight = validate_weight(weight)
        with self.transaction() as db:
            cursor = db.execute(
                "UPDATE aristas SET peso = ? WHERE id = ?", (weight, edge_id)
            )
            self._require_changed(cursor, "La arista")

    def delete_edge(self, edge_id: int) -> None:
        """Elimina una arista."""
        with self.transaction() as db:
            cursor = db.execute("DELETE FROM aristas WHERE id = ?", (edge_id,))
            self._require_changed(cursor, "La arista")

    # ---------- Operaciones sobre todo el grafo ----------

    def snapshot(self) -> tuple[list[dict], list[dict]]:
        """Devuelve (nodos, aristas)."""
        return self.list_nodes(), self.list_edges()

    def load_graph(self) -> Graph:
        """Lee la base y arma un Graph (aquí Dijkstra lee de SQLite)."""
        nodes, edges = self.snapshot()
        graph = Graph()
        for node in nodes:
            graph.add_node(node["name"])
        for edge in edges:
            graph.add_edge(edge["origin"], edge["destination"], edge["weight"])
        return graph

    def replace_graph(self, graph: Graph) -> None:
        """Borra todo y guarda otro grafo, en una sola transacción."""
        with self.transaction() as db:
            db.execute("DELETE FROM aristas")
            db.execute("DELETE FROM nodos")
            node_ids = {}  # nombre -> id que le dio SQLite
            for node in graph.nodes:
                cursor = db.execute(
                    "INSERT INTO nodos (nombre) VALUES (?)", (node.name,)
                )
                node_ids[node.name] = cursor.lastrowid
            for edge in graph.edges:
                db.execute(
                    "INSERT INTO aristas (origen_id, destino_id, peso) "
                    "VALUES (?, ?, ?)",
                    (
                        node_ids[edge.origin],
                        node_ids[edge.destination],
                        edge.weight,
                    ),
                )

    def clear(self) -> None:
        """Deja el grafo vacío."""
        self.replace_graph(Graph())

    def migrate_from_csv(self, csv_path=EXAMPLE_CSV_PATH) -> tuple[int, int]:
        """Pasa un CSV a SQLite. Devuelve (nodos, aristas) migrados.

        Primero se lee y valida todo el CSV; si falla, la base no cambia.
        """
        graph = csv_persistence.load_graph(csv_path)
        self.replace_graph(graph)
        return len(graph.nodes), len(graph.edges)

    @staticmethod
    def _require_changed(cursor: sqlite3.Cursor, what: str) -> None:
        """Si el UPDATE/DELETE no tocó ninguna fila, el id no existía."""
        if cursor.rowcount == 0:
            raise GraphError(f"{what} no existe.")
