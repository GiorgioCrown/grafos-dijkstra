"""Pruebas del backend web y del menú de línea de comandos."""

import contextlib
import io
import json
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

from app import create_server
from src import cli
from src.database import GraphRepository


class WebBackendTests(unittest.TestCase):
    """Peticiones reales contra un servidor temporal."""

    def setUp(self):
        """Arranca el backend en un puerto libre con una base temporal."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        repository = GraphRepository(Path(folder.name) / "web.db")
        repository.migrate_from_csv()
        self.server = create_server(repository, port=0)  # 0 = puerto libre
        thread = threading.Thread(target=self.server.serve_forever)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method, path, body=None, kind="application/json"):
        """Envía una petición y devuelve (estado, contenido)."""
        connection = HTTPConnection("127.0.0.1", self.server.server_port)
        connection.request(method, path, body, {"Content-Type": kind})
        response = connection.getresponse()
        content = response.read()
        connection.close()
        return response.status, content

    def test_shortest_path(self):
        """La API devuelve la ruta y la distancia del ejemplo."""
        body = json.dumps({"origin": "A", "destination": "F"})
        status, content = self.request("POST", "/api/path", body)
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(content)["distance"], 13)

    def test_crud(self):
        """Agregar un nodo y verlo en el grafo."""
        self.request("POST", "/api/nodes", '{"name": "G"}')
        _, content = self.request("GET", "/api/graph")
        names = [node["name"] for node in json.loads(content)["nodes"]]
        self.assertIn("G", names)

    def test_errors_have_a_message(self):
        """Los errores responden con un mensaje."""
        cases = [
            ("POST", "/api/nodes", "{", 400),  # JSON roto
            ("POST", "/api/nodes", '{"name": ""}', 400),  # nombre vacío
            ("DELETE", "/api/nodes/999", "{}", 400),  # id inexistente
            ("GET", "/api/nada", None, 404),  # ruta inexistente
        ]
        for method, path, body, expected in cases:
            status, content = self.request(method, path, body)
            self.assertEqual(status, expected)
            self.assertTrue(json.loads(content)["error"])

    def test_rejects_non_json(self):
        """Se rechaza lo que no se envía como JSON."""
        status, _ = self.request(
            "POST", "/api/graph/clear", "{}", "text/plain"
        )
        self.assertEqual(status, 400)

    def test_downloads(self):
        """El CSV y la imagen de Matplotlib se descargan."""
        status, content = self.request("GET", "/api/graph/export")
        self.assertTrue(content.startswith(b"origen,destino,peso"))
        status, content = self.request(
            "GET", "/api/graph/image?origin=A&destination=F"
        )
        self.assertEqual(status, 200)
        self.assertTrue(content.startswith(b"\x89PNG"))


class CommandLineTests(unittest.TestCase):
    """El menú atiende opciones sin cerrarse ante errores."""

    def test_menu_session(self):
        """Crea un grafo, calcula una ruta y sobrevive a errores."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        answers = [
            "abc",  # opción inválida
            "2", "",  # nodo con nombre vacío
            "2", "A", "2", "B",
            "3", "A", "B", "no",  # peso inválido
            "3", "A", "B", "5",
            "10", str(Path(folder.name) / "falta.csv"),  # archivo inexistente
            "6", "x",  # id inválido
            "11", "A", "B",
            "9", str(Path(folder.name) / "salida.csv"),
            "0",
        ]
        output = io.StringIO()
        repository = GraphRepository(Path(folder.name) / "cli.db")
        with patch("src.cli.GraphRepository", return_value=repository):
            with patch("builtins.input", side_effect=answers):
                with contextlib.redirect_stdout(output):
                    cli.main()

        text = output.getvalue()
        for expected in (
            "Opción no válida",
            "no puede estar vacío",
            "no es un número válido",
            "Archivo no encontrado",
            "El id debe ser un número entero",
            "Ruta más corta: A - B",
            "Distancia total: 5",
        ):
            self.assertIn(expected, text)
        self.assertTrue((Path(folder.name) / "salida.csv").is_file())


if __name__ == "__main__":
    unittest.main()
