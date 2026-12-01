"""Pruebas de la persistencia en CSV."""

import tempfile
import unittest
from pathlib import Path

from src.csv_persistence import load_graph, save_graph
from src.graph import Graph, GraphError


class CSVTests(unittest.TestCase):
    """Guardar, cargar y errores de archivo."""

    def setUp(self):
        """Crea una carpeta temporal."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def test_save_and_load_keeps_everything(self):
        """Al volver a cargar se conservan nodos, aristas y pesos."""
        graph = Graph()
        for name in ("A", "B", "Centro, norte", "Aislado"):
            graph.add_node(name)
        graph.add_edge("A", "B", 2.5)
        graph.add_edge("B", "Centro, norte", 7)
        path = str(self.folder / "grafo.csv")
        save_graph(graph, path)

        loaded = load_graph(path)

        self.assertEqual(
            [node.name for node in loaded.nodes],
            ["A", "B", "Centro, norte", "Aislado"],
        )
        self.assertEqual(
            [(e.origin, e.destination, e.weight) for e in loaded.edges],
            [("A", "B", 2.5), ("B", "Centro, norte", 7.0)],
        )

    def test_missing_file_and_empty_path(self):
        """Archivo inexistente o ruta vacía: GraphError."""
        for path in (str(self.folder / "no_existe.csv"), "   "):
            with self.assertRaises(GraphError):
                load_graph(path)

    def test_invalid_contents(self):
        """Formatos y datos incorrectos se rechazan con GraphError."""
        cases = [
            "",
            "a,b,c\nA,B,1\n",
            "origen,destino,peso\nA,B\n",
            "origen,destino,peso\nA,B,mucho\n",
            "origen,destino,peso\nA,B,-3\n",
            "origen,destino,peso\n,B,1\n",
            "origen,destino,peso\nA,B,1\nB,A,2\n",
        ]
        for text in cases:
            path = self.folder / "malo.csv"
            path.write_text(text, encoding="utf-8")
            with self.assertRaises(GraphError):
                load_graph(str(path))

    def test_binary_file(self):
        """Un archivo que no es texto UTF-8 se rechaza."""
        path = self.folder / "binario.csv"
        path.write_bytes(b"\xff\xfe\x00\x81")
        with self.assertRaises(GraphError):
            load_graph(str(path))


if __name__ == "__main__":
    unittest.main()
