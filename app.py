"""Backend de la interfaz web (la parte visual está en la carpeta web/).

Cumple RF-07, RF-08 y RF-09: recibe las peticiones de la página, llama al
repository y responde. Aquí no hay SQL ni Dijkstra: solo se presenta.

Ejecutar con:  python app.py
"""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

from src import csv_persistence, visualization
from src.database import GraphRepository
from src.graph import GraphError

HOST = "127.0.0.1"
PORT = 8000


class Handler(BaseHTTPRequestHandler):
    """Atiende cada petición HTTP que llega desde la página."""

    repository: GraphRepository  # se asigna en create_server()

    # Python llama a uno de estos métodos según el tipo de petición.
    def do_GET(self):
        self.handle_request("GET")

    def do_POST(self):
        self.handle_request("POST")

    def do_PUT(self):
        self.handle_request("PUT")

    def do_DELETE(self):
        self.handle_request("DELETE")

    def handle_request(self, method: str) -> None:
        """Ejecuta la petición y convierte los errores en mensajes."""
        try:
            self.route(method)
        except GraphError as error:
            self.send_json({"error": str(error)}, 400)
        except Exception:
            # El servidor no debe cerrarse por un error inesperado.
            self.send_json({"error": "Error inesperado en el servidor."}, 500)

    def route(self, method: str) -> None:
        """Decide qué hacer según el método y la dirección pedida."""
        repo = self.repository
        url = urlsplit(self.path)
        path = url.path.rstrip("/")
        query = {key: value[0] for key, value in parse_qs(url.query).items()}

        # Si la dirección termina en número (/api/nodes/3) ese es el id.
        item_id = None
        start, _, last = path.rpartition("/")
        if last.isdigit():
            path, item_id = start, int(last)

        body = {}
        if method != "GET":
            body = self.read_body()

        action = f"{method} {path}"

        if action == "GET /api/graph":
            nodes, edges = repo.snapshot()
            self.send_json({"nodes": nodes, "edges": edges})

        elif action == "GET /api/graph/export":  # guardar CSV
            text = csv_persistence.graph_to_text(repo.load_graph())
            self.send_bytes(text.encode("utf-8"), "text/csv; charset=utf-8")

        elif action == "GET /api/graph/image":  # imagen de Matplotlib
            graph = repo.load_graph()
            route = []
            if query.get("origin") and query.get("destination"):
                route = graph.shortest_path(
                    query["origin"], query["destination"]
                ).path
            image = visualization.render_graph_png(graph, route)
            self.send_bytes(image, "image/png")

        elif action == "POST /api/path":  # Dijkstra
            result = repo.load_graph().shortest_path(
                body.get("origin"), body.get("destination")
            )
            self.send_json({"path": result.path, "distance": result.distance})

        elif action == "POST /api/nodes":
            repo.create_node(body.get("name"))
            self.send_message("Nodo agregado.")

        elif action == "PUT /api/nodes":
            repo.update_node(self.require_id(item_id), body.get("name"))
            self.send_message("Nodo renombrado.")

        elif action == "DELETE /api/nodes":
            repo.delete_node(self.require_id(item_id))
            self.send_message("Nodo y sus aristas eliminados.")

        elif action == "POST /api/edges":
            repo.create_edge(
                body.get("origin_id"),
                body.get("destination_id"),
                body.get("weight"),
            )
            self.send_message("Arista agregada.")

        elif action == "PUT /api/edges":
            repo.update_edge(self.require_id(item_id), body.get("weight"))
            self.send_message("Peso actualizado.")

        elif action == "DELETE /api/edges":
            repo.delete_edge(self.require_id(item_id))
            self.send_message("Arista eliminada.")

        elif action == "POST /api/graph/clear":  # grafo nuevo
            repo.clear()
            self.send_message("Grafo nuevo creado.")

        elif action == "POST /api/graph/example":  # cargar el ejemplo A-F
            repo.migrate_from_csv()
            self.send_message("Ejemplo cargado.")

        elif action == "POST /api/graph/import":  # cargar un CSV subido
            graph = csv_persistence.graph_from_text(body.get("csv", ""))
            repo.replace_graph(graph)
            self.send_message("CSV importado.")

        else:
            self.send_json({"error": "Ruta no encontrada."}, 404)

    @staticmethod
    def require_id(item_id: int | None) -> int:
        """Comprueba que la dirección trajera un id."""
        if item_id is None:
            raise GraphError("Falta el id en la dirección.")
        return item_id

    def read_body(self) -> dict:
        """Lee el JSON que envía la página."""
        # Exigir JSON impide que otra página web mande formularios
        # a este servidor sin que el navegador pida permiso antes.
        if not self.headers.get("Content-Type", "").startswith(
            "application/json"
        ):
            raise GraphError("La petición debe enviarse como JSON.")
        size = int(self.headers.get("Content-Length", 0))
        try:
            body = json.loads(self.rfile.read(size) or "{}")
        except ValueError:
            raise GraphError("El JSON no es válido.")
        if not isinstance(body, dict):
            raise GraphError("El JSON debe ser un objeto.")
        return body

    def send_message(self, message: str) -> None:
        """Responde con un mensaje de éxito."""
        self.send_json({"message": message})

    def send_json(self, data: dict, status: int = 200) -> None:
        """Responde con un objeto JSON."""
        text = json.dumps(data, ensure_ascii=False)
        self.send_bytes(text.encode("utf-8"), "application/json", status)

    def send_bytes(
        self, content: bytes, content_type: str, status: int = 200
    ) -> None:
        """Escribe la respuesta HTTP: estado, encabezados y contenido."""
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)


def create_server(repository: GraphRepository, port: int = PORT):
    """Crea el servidor (sin iniciarlo) conectado a un repository."""
    Handler.repository = repository
    return ThreadingHTTPServer((HOST, port), Handler)


def main() -> None:
    """Inicia el backend."""
    try:
        server = create_server(GraphRepository())
    except OSError:
        print(f"No se pudo usar el puerto {PORT}: quizá ya está ocupado.")
        return
    print(f"Backend listo en http://{HOST}:{PORT} (Ctrl+C para detenerlo)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")


if __name__ == "__main__":
    main()
