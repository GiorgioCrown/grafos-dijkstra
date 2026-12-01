"""Grafo ponderado y algoritmo de Dijkstra.

Cumple RF-01 (nodos y aristas con POO), RF-02 (distancia mínima) y
RF-03 (ruta completa y costo total).

Este archivo NO sabe nada de SQLite, CSV ni de la web: solo trabaja
con objetos en memoria.
"""

import heapq
import math
from dataclasses import dataclass


class GraphError(Exception):
    """Único tipo de error del proyecto; su mensaje se muestra al usuario."""


def validate_name(name: object) -> str:
    """Devuelve el nombre sin espacios, o lanza GraphError si es inválido."""
    if not isinstance(name, str) or not name.strip():
        raise GraphError("El nombre del nodo no puede estar vacío.")
    name = name.strip()
    if len(name) > 30:
        raise GraphError("El nombre del nodo admite máximo 30 caracteres.")
    return name


def validate_weight(weight: object) -> float:
    """Convierte el peso a número y comprueba que sea mayor que cero."""
    if weight is None or str(weight).strip() == "":
        raise GraphError("El peso no puede estar vacío.")
    try:
        number = float(weight)
    except (TypeError, ValueError):
        raise GraphError(f"El peso '{weight}' no es un número válido.")
    # isfinite descarta "nan" e "inf", que float() sí acepta.
    if not math.isfinite(number) or number <= 0:
        raise GraphError("El peso debe ser un número mayor que cero.")
    return number


def format_weight(weight: float) -> str:
    """Muestra 4.0 como '4' y 2.5 como '2.5'."""
    return str(int(weight)) if weight.is_integer() else str(weight)


@dataclass
class Node:
    """Un nodo (vértice) del grafo."""

    name: str


@dataclass
class Edge:
    """Una arista: une dos nodos y tiene un peso. No tiene dirección."""

    origin: str
    destination: str
    weight: float


@dataclass
class PathResult:
    """Resultado de Dijkstra: la ruta nodo por nodo y su costo total."""

    path: list[str]
    distance: float


class Graph:
    """Grafo no dirigido: guarda una lista de nodos y una de aristas."""

    def __init__(self) -> None:
        """Crea un grafo vacío."""
        self.nodes: list[Node] = []
        self.edges: list[Edge] = []

    def has_node(self, name: str) -> bool:
        """Dice si ya existe un nodo con ese nombre."""
        return any(node.name == name for node in self.nodes)

    def add_node(self, name: str) -> None:
        """Agrega un nodo. Lanza GraphError si es inválido o ya existe."""
        name = validate_name(name)
        if self.has_node(name):
            raise GraphError(f"El nodo '{name}' ya existe.")
        self.nodes.append(Node(name))

    def add_edge(self, origin: str, destination: str, weight: object) -> None:
        """Une dos nodos que ya existen con una arista."""
        origin = validate_name(origin)
        destination = validate_name(destination)
        weight = validate_weight(weight)
        for name in (origin, destination):
            if not self.has_node(name):
                raise GraphError(f"El nodo '{name}' no existe.")
        if origin == destination:
            raise GraphError("Una arista debe unir dos nodos diferentes.")
        if self._find_edge(origin, destination) is not None:
            raise GraphError(
                f"Ya existe una arista entre '{origin}' y '{destination}'."
            )
        self.edges.append(Edge(origin, destination, weight))

    def shortest_path(self, origin: str, destination: str) -> PathResult:
        """Calcula la ruta más corta con el algoritmo de Dijkstra.

        Idea: se va "fijando" el nodo más cercano al origen que todavía
        no se ha fijado, y desde él se intenta mejorar la distancia de
        sus vecinos. Cuando se fija el destino, ya se tiene su mejor ruta.
        """
        origin = validate_name(origin)
        destination = validate_name(destination)
        for name in (origin, destination):
            if not self.has_node(name):
                raise GraphError(f"El nodo '{name}' no existe.")

        distances = {origin: 0.0}  # mejor distancia conocida a cada nodo
        previous = {}  # de qué nodo venimos para llegar a cada nodo
        fixed = set()  # nodos cuya distancia ya es definitiva
        queue = [(0.0, origin)]  # cola de prioridad: lo más cercano primero

        while queue:
            distance, current = heapq.heappop(queue)
            if current in fixed:
                continue  # entrada vieja: ya se encontró un camino mejor
            fixed.add(current)
            if current == destination:
                break
            for neighbor, weight in self._neighbors(current):
                new_distance = distance + weight
                if new_distance < distances.get(neighbor, math.inf):
                    distances[neighbor] = new_distance
                    previous[neighbor] = current
                    heapq.heappush(queue, (new_distance, neighbor))

        if destination not in fixed:
            raise GraphError(
                f"No existe un camino entre '{origin}' y '{destination}'."
            )

        # Se reconstruye la ruta de atrás hacia adelante y se voltea.
        path = [destination]
        while path[-1] != origin:
            path.append(previous[path[-1]])
        path.reverse()
        return PathResult(path, distances[destination])

    def _find_edge(self, name_a: str, name_b: str) -> Edge | None:
        """Busca la arista entre dos nodos, sin importar el orden."""
        for edge in self.edges:
            if {edge.origin, edge.destination} == {name_a, name_b}:
                return edge
        return None

    def _neighbors(self, name: str) -> list[tuple[str, float]]:
        """Devuelve (vecino, peso) de cada arista que toca al nodo."""
        result = []
        for edge in self.edges:
            if edge.origin == name:
                result.append((edge.destination, edge.weight))
            elif edge.destination == name:
                result.append((edge.origin, edge.weight))
        return result
