"""Pruebas de SQLite (repository) y de la migración."""

import tempfile
import unittest
from pathlib import Path

from src.database import GraphRepository
from src.graph import GraphError


class RepositoryTests(unittest.TestCase):
    """Esquema, CRUD, transacciones y migración."""

    def setUp(self):
        """Crea una base temporal."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.repository = GraphRepository(self.folder / "prueba.db")

    def test_node_crud(self):
        """Alta, consulta, cambio y baja de un nodo."""
        self.repository.create_node("A")
        node = self.repository.find_node("A")
        self.repository.update_node(node["id"], "Z")
        self.assertEqual(self.repository.list_nodes()[0]["name"], "Z")
        self.repository.delete_node(node["id"])
        self.assertEqual(self.repository.list_nodes(), [])

    def test_edge_crud_and_cascade(self):
        """Alta, cambio y baja de aristas; borrar un nodo borra sus aristas."""
        self.repository.create_node("A")
        self.repository.create_node("B")
        a = self.repository.find_node("A")["id"]
        b = self.repository.find_node("B")["id"]

        self.repository.create_edge(a, b, 3)
        edge = self.repository.list_edges()[0]
        self.assertEqual((edge["origin"], edge["weight"]), ("A", 3))

        self.repository.update_edge(edge["id"], 9)
        self.assertEqual(self.repository.list_edges()[0]["weight"], 9)

        self.repository.delete_edge(edge["id"])
        self.assertEqual(self.repository.list_edges(), [])

        self.repository.create_edge(a, b, 3)
        self.repository.delete_node(a)  # el CASCADE borra la arista
        self.assertEqual(self.repository.list_edges(), [])

    def test_invalid_operations(self):
        """Duplicados, ids inexistentes y pesos malos lanzan GraphError."""
        self.repository.create_node("A")
        self.repository.create_node("B")
        a = self.repository.find_node("A")["id"]
        b = self.repository.find_node("B")["id"]
        self.repository.create_edge(a, b, 1)
        with self.assertRaises(GraphError):
            self.repository.create_node("A")  # nombre repetido
        with self.assertRaises(GraphError):
            self.repository.create_edge(b, a, 1)  # misma arista al revés
        with self.assertRaises(GraphError):
            self.repository.create_edge(a, 999, 1)  # nodo inexistente
        with self.assertRaises(GraphError):
            self.repository.create_edge(a, a, 1)  # a sí mismo
        with self.assertRaises(GraphError):
            self.repository.create_edge(a, b, "abc")  # peso inválido
        with self.assertRaises(GraphError):
            self.repository.delete_node(999)  # id inexistente

    def test_sql_injection_is_just_text(self):
        """Con parámetros ?, el texto malicioso se guarda como un nombre."""
        name = "x'); DROP TABLE nodos;--"
        self.repository.create_node(name)
        self.assertEqual(self.repository.find_node(name)["name"], name)

    def test_rollback_on_error(self):
        """Si falla algo a la mitad, no queda nada guardado."""
        self.repository.create_node("A")
        with self.assertRaises(GraphError):
            with self.repository.transaction() as db:
                db.execute("INSERT INTO nodos (nombre) VALUES ('B')")
                db.execute("INSERT INTO nodos (nombre) VALUES ('A')")  # falla
        names = [node["name"] for node in self.repository.list_nodes()]
        self.assertEqual(names, ["A"])  # 'B' se deshizo con el rollback

    def test_migration_and_dijkstra_from_database(self):
        """Tras migrar el CSV, Dijkstra lee de SQLite y da 13."""
        self.assertEqual(self.repository.migrate_from_csv(), (6, 9))
        result = self.repository.load_graph().shortest_path("A", "F")
        self.assertEqual(result.path, ["A", "C", "B", "D", "E", "F"])
        self.assertEqual(result.distance, 13)

    def test_failed_migration_keeps_data(self):
        """Un CSV inválido no borra lo que ya estaba guardado."""
        self.repository.migrate_from_csv()
        broken = self.folder / "roto.csv"
        broken.write_text("origen,destino,peso\nA,B,x\n", encoding="utf-8")
        with self.assertRaises(GraphError):
            self.repository.migrate_from_csv(broken)
        self.assertEqual(len(self.repository.list_edges()), 9)


if __name__ == "__main__":
    unittest.main()
