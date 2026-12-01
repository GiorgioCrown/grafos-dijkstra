"""Menú de línea de comandos.

Cumple RF-04 (crear, agregar y listar), RF-03 (mostrar ruta y costo) y
RF-06 (los errores se muestran y el programa no se cierra).
Solo presenta: los datos los manejan database.py y csv_persistence.py.

Ejecutar con:  python -m src.cli
"""

from src import csv_persistence
from src.database import EXAMPLE_CSV_PATH, GraphRepository
from src.graph import GraphError, format_weight


def create_graph(repository: GraphRepository) -> None:
    """Vacía la base (después de confirmar)."""
    if input("Se borrarán todos los datos. ¿Continuar? (s/n): ") == "s":
        repository.clear()
        print("Grafo nuevo creado.")


def add_node(repository: GraphRepository) -> None:
    """Pide un nombre y agrega el nodo."""
    repository.create_node(input("Nombre del nodo: "))
    print("Nodo agregado.")


def add_edge(repository: GraphRepository) -> None:
    """Pide dos nodos y un peso, y agrega la arista."""
    origin = repository.find_node(input("Nodo origen: "))
    destination = repository.find_node(input("Nodo destino: "))
    repository.create_edge(origin["id"], destination["id"], input("Peso: "))
    print("Arista agregada.")


def list_graph(repository: GraphRepository) -> None:
    """Muestra los nodos y las aristas guardados."""
    nodes, edges = repository.snapshot()
    print("Nodos:")
    for node in nodes:
        print(f"  [{node['id']}] {node['name']}")
    print("Aristas:")
    for edge in edges:
        weight = format_weight(edge["weight"])
        print(f"  [{edge['id']}] {edge['origin']} - {edge['destination']}: "
              f"{weight}")


def rename_node(repository: GraphRepository) -> None:
    """Cambia el nombre de un nodo."""
    node = repository.find_node(input("Nodo a renombrar: "))
    repository.update_node(node["id"], input("Nombre nuevo: "))
    print("Nodo renombrado.")


def change_weight(repository: GraphRepository) -> None:
    """Cambia el peso de una arista, elegida por su id."""
    list_graph(repository)
    edge_id = read_id("Id de la arista: ")
    repository.update_edge(edge_id, input("Peso nuevo: "))
    print("Peso actualizado.")


def delete_node(repository: GraphRepository) -> None:
    """Elimina un nodo y sus aristas."""
    node = repository.find_node(input("Nodo a eliminar: "))
    repository.delete_node(node["id"])
    print("Nodo eliminado.")


def delete_edge(repository: GraphRepository) -> None:
    """Elimina una arista, elegida por su id."""
    list_graph(repository)
    repository.delete_edge(read_id("Id de la arista: "))
    print("Arista eliminada.")


def save_csv(repository: GraphRepository) -> None:
    """Guarda el grafo de la base en un archivo CSV."""
    csv_persistence.save_graph(
        repository.load_graph(), input("Archivo CSV de salida: ")
    )
    print("Grafo guardado.")


def load_csv(repository: GraphRepository) -> None:
    """Carga un CSV y lo migra a SQLite (Enter usa el ejemplo)."""
    path = input("Archivo CSV (Enter para el ejemplo): ").strip()
    nodes, edges = repository.migrate_from_csv(path or EXAMPLE_CSV_PATH)
    print(f"Se cargaron {nodes} nodos y {edges} aristas.")


def find_route(repository: GraphRepository) -> None:
    """Calcula la ruta más corta leyendo el grafo desde SQLite."""
    result = repository.load_graph().shortest_path(
        input("Nodo origen: "), input("Nodo destino: ")
    )
    print("Ruta más corta:", " - ".join(result.path))
    print("Distancia total:", format_weight(result.distance))


def read_id(prompt: str) -> int:
    """Lee un número entero; si no lo es, lanza GraphError."""
    try:
        return int(input(prompt))
    except ValueError:
        raise GraphError("El id debe ser un número entero.")


# Cada opción del menú: número -> (texto, función que la ejecuta).
OPTIONS = {
    "1": ("Crear un grafo nuevo", create_graph),
    "2": ("Agregar nodo", add_node),
    "3": ("Agregar arista", add_edge),
    "4": ("Listar nodos y aristas", list_graph),
    "5": ("Renombrar nodo", rename_node),
    "6": ("Cambiar peso de una arista", change_weight),
    "7": ("Eliminar nodo", delete_node),
    "8": ("Eliminar arista", delete_edge),
    "9": ("Guardar grafo en CSV", save_csv),
    "10": ("Cargar grafo desde CSV", load_csv),
    "11": ("Calcular ruta más corta (Dijkstra)", find_route),
}


def main() -> None:
    """Muestra el menú hasta que el usuario escribe 0."""
    repository = GraphRepository()
    while True:
        print("\n=== Grafos y Dijkstra ===")
        for number, (text, _) in OPTIONS.items():
            print(f"{number:>2}. {text}")
        print(" 0. Salir")
        try:
            choice = input("Elige una opción: ").strip()
            if choice == "0":
                break
            if choice not in OPTIONS:
                print("Opción no válida.")
                continue
            OPTIONS[choice][1](repository)
        except GraphError as error:
            # RF-06: se muestra el mensaje y el menú sigue funcionando.
            print(f"Error: {error}")
        except (EOFError, KeyboardInterrupt):
            break
    print("Hasta luego.")


if __name__ == "__main__":
    main()
