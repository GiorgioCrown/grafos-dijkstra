# Grafos y Dijkstra

Aplicación que gestiona un grafo ponderado **no dirigido**, calcula la ruta
más corta con el algoritmo de Dijkstra y guarda la información en SQLite,
con importación y exportación en CSV. Se usa desde una interfaz web o desde
un menú de línea de comandos.

| Parte | Tecnología |
| --- | --- |
| Lógica y datos | Python, `sqlite3`, `csv`, `heapq` |
| Backend web | Python, `http.server` (biblioteca estándar) |
| Imagen del grafo | Matplotlib |
| Interfaz web | Next.js, shadcn/ui, three.js (en lugar de Streamlit) |
| Pruebas | `unittest` |

## Requisitos

- Python 3.10 o superior
- Node.js 20.9 o superior (solo para la interfaz web)
- Conexión a internet para instalar las dependencias la primera vez

## Instalación

Desde la carpeta del proyecto:

```bash
pip install -r requirements.txt
cd web
npm install
cd ..
```

## Interfaz web

Se necesitan **dos terminales** abiertas.

Terminal 1, backend (desde la carpeta del proyecto):

```bash
python app.py
```

Terminal 2, interfaz:

```bash
cd web
npm run dev
```

Abre <http://localhost:3000>. Si el puerto 3000 está ocupado, Next.js indica
en la terminal cuál usó.

Para la versión optimizada usa `npm run build` y después `npm start`.

La aplicación está pensada para ejecutarse en tu equipo: el backend y la
interfaz solo escuchan en la dirección local.

## Línea de comandos

```bash
python -m src.cli
```

El menú permite crear un grafo, agregar, listar, modificar y eliminar nodos
y aristas, guardar y cargar CSV y calcular la ruta más corta.

## Migración de CSV a SQLite

```bash
python migrate_csv.py            # usa data/aristas.csv
python migrate_csv.py otro.csv   # usa otro archivo
```

La migración **reemplaza** el contenido de la base. El CSV se valida completo
antes de modificar nada.

## Formato CSV

```csv
origen,destino,peso
A,B,4
A,C,2
G,,
```

- Los pesos son números mayores que cero, con punto decimal.
- Una fila con solo `origen` (como `G,,`) es un nodo sin aristas.
- El archivo debe estar en UTF-8.

## Pruebas

```bash
python -m unittest discover -s tests -v
```

## Ejemplo de verificación

Con el grafo de `data/aristas.csv`, la ruta más corta de **A** a **F** es
**A - C - B - D - E - F**, con distancia total **13**.

## Estructura

```text
app.py                  Backend de la interfaz web
migrate_csv.py          Script de migración CSV a SQLite
grafos.db               Base de datos generada desde el CSV
requirements.txt        Dependencias de Python
data/aristas.csv        Grafo de ejemplo
src/graph.py            Clases del grafo y Dijkstra
src/database.py         Repository SQLite: esquema, CRUD, transacciones
src/csv_persistence.py  Guardar y cargar CSV
src/visualization.py    Imagen del grafo con Matplotlib
src/cli.py              Menú de línea de comandos
tests/                  Pruebas de Dijkstra, CSV, SQLite e interfaces
web/                    Interfaz web (Next.js)
```

## Base de datos

- `nodos(id, nombre)`: `id` es clave primaria y `nombre` es único.
- `aristas(id, origen_id, destino_id, peso)`: `origen_id` y `destino_id` son
  claves foráneas a `nodos` con borrado en cascada.

Todas las consultas con datos del usuario usan parámetros `?`. Cada operación
se ejecuta en una transacción con `commit` al terminar y `rollback` si hay un
error.

## Dónde se cumple cada requisito

| Requisito | Ubicación |
| --- | --- |
| RF-01 a RF-03 | `src/graph.py` (la ruta se muestra en `src/cli.py` y en la web) |
| RF-04 | `src/cli.py` |
| RF-05, RF-06 | `src/csv_persistence.py` y `src/cli.py` |
| RF-07 a RF-09 | `app.py` (backend) y `web/src/components/` (pantallas) |
| RF-08, imagen | `src/visualization.py` y `web/src/components/graph/` |
| RF-10 a RF-12 | `src/database.py` y `migrate_csv.py` |
| RNF-02 | `src/database.py` no tiene interfaz; `src/graph.py` no depende de ella |
| RNF-03, RNF-04 | `src/database.py` |

> **Nota sobre RF-07:** el documento de requisitos pide Streamlit. En este
> proyecto la interfaz web está hecha con Next.js y ofrece las mismas
> funciones: panel lateral, selectores, campos, botones, visualización del
> grafo y mensajes de éxito y de error.
