"""Pruebas del grafo y de Dijkstra."""

import unittest

from src.csv_persistence import load_graph
from src.database import EXAMPLE_CSV_PATH
from src.graph import Graph, GraphError


class DijkstraTests(unittest.TestCase):
    """Resultados de la ruta más corta."""

    def setUp(self):
        """Carga el grafo de ejemplo A-F."""
        self.graph = load_graph(EXAMPLE_CSV_PATH)

    def test_example_route_from_a_to_f(self):
        """El ejemplo del documento: A - C - B - D - E - F con distancia 13."""
        result = self.graph.shortest_path("A", "F")
        self.assertEqual(result.path, ["A", "C", "B", "D", "E", "F"])
        self.assertEqual(result.distance, 13)

    def test_route_back(self):
        """El grafo no es dirigido: la ruta de regreso es la inversa."""
        result = self.graph.shortest_path("F", "A")
        self.assertEqual(result.path, ["F", "E", "D", "B", "C", "A"])

    def test_same_node(self):
        """De un nodo a sí mismo la distancia es cero."""
        result = self.graph.shortest_path("A", "A")
        self.assertEqual((result.path, result.distance), (["A"], 0))

    def test_errors(self):
        """Sin camino, nodo inexistente o nombre vacío: GraphError."""
        self.graph.add_node("Z")
        for origin, destination in [("A", "Z"), ("A", "Q"), ("", "A")]:
            with self.assertRaises(GraphError):
                self.graph.shortest_path(origin, destination)


class ValidationTests(unittest.TestCase):
    """Validación de nodos y aristas."""

    def setUp(self):
        """Grafo con dos nodos."""
        self.graph = Graph()
        self.graph.add_node("A")
        self.graph.add_node("B")

    def test_invalid_weights(self):
        """Pesos vacíos, no numéricos o no positivos se rechazan."""
        for weight in ("", None, "x", 0, -1, "nan", "inf"):
            with self.assertRaises(GraphError):
                self.graph.add_edge("A", "B", weight)

    def test_duplicates_and_loops(self):
        """No se repiten nodos ni aristas, ni hay aristas de un nodo a sí."""
        with self.assertRaises(GraphError):
            self.graph.add_node(" A ")
        with self.assertRaises(GraphError):
            self.graph.add_edge("A", "A", 1)
        self.graph.add_edge("A", "B", 1)
        with self.assertRaises(GraphError):
            self.graph.add_edge("B", "A", 2)

    def test_invalid_names(self):
        """Nombres vacíos o demasiado largos se rechazan."""
        for name in ("", "   ", "x" * 31, None):
            with self.assertRaises(GraphError):
                self.graph.add_node(name)


if __name__ == "__main__":
    unittest.main()
