"""Dibuja el grafo como imagen PNG con Matplotlib (parte de RF-08)."""

import io
import math

from matplotlib.figure import Figure

from src.graph import Graph, format_weight


def render_graph_png(graph: Graph, route: list[str] = ()) -> bytes:
    """Dibuja el grafo y marca en naranja la ruta recibida."""
    # Los nodos se reparten en un círculo.
    positions = {}
    for index, node in enumerate(graph.nodes):
        angle = 2 * math.pi * index / len(graph.nodes)
        positions[node.name] = (math.cos(angle), math.sin(angle))

    # Pares de nodos consecutivos de la ruta, sin importar el orden.
    route_pairs = [{a, b} for a, b in zip(route, route[1:])]

    figure = Figure(figsize=(8, 6))
    axes = figure.add_subplot()
    axes.set_axis_off()
    axes.set_aspect("equal")

    for edge in graph.edges:
        x1, y1 = positions[edge.origin]
        x2, y2 = positions[edge.destination]
        on_route = {edge.origin, edge.destination} in route_pairs
        color = "#d9480f" if on_route else "#9aa5b1"
        width = 3 if on_route else 1
        axes.plot([x1, x2], [y1, y2], color=color, linewidth=width)
        # El peso se escribe en la mitad de la arista.
        axes.text(
            (x1 + x2) / 2,
            (y1 + y2) / 2,
            format_weight(edge.weight),
            ha="center",
            va="center",
            bbox={"facecolor": "white", "edgecolor": color},
            parse_math=False,
        )

    for name, (x, y) in positions.items():
        color = "#d9480f" if name in route else "#1f2a44"
        axes.scatter([x], [y], s=800, color=color, zorder=3)
        axes.text(x * 1.15, y * 1.15, name, ha="center", fontsize=13,
                  parse_math=False)

    buffer = io.BytesIO()
    figure.savefig(buffer, format="png", dpi=110, bbox_inches="tight")
    return buffer.getvalue()
