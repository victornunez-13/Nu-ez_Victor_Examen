from typing import Optional
from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from db import get_db
from validators import validar_vuelo

router = APIRouter(prefix="/api/vuelos", tags=["Vuelos"])

MENSAJE_NO_ENCONTRADO = "vuelo no encontrado."


def _parsear_id(raw: str) -> Optional[int]:
    if raw.isdigit():
        valor = int(raw)
        return valor if valor > 0 else None
    return None


def _obtener_por_id(cur, vuelo_id: int) -> Optional[dict]:
    cur.execute("SELECT * FROM vuelos WHERE id = %s", (vuelo_id,))
    row = cur.fetchone()
    if not row:
        return None
    data = dict(row)
    data["precio"] = float(data["precio"])
    return data


@router.get("")
def listar_vuelos(search: str = "", categoria: str = ""):
    search = search.strip()
    categoria = categoria.strip()

    condiciones = []
    parametros = []

    if search:
        condiciones.append("(nombre LIKE %s OR codigo LIKE %s OR descripcion LIKE %s)")
        like = f"%{search}%"
        parametros.extend([like, like, like])

    if categoria:
        condiciones.append("categoria = %s")
        parametros.append(categoria)

    where = f"WHERE {' AND '.join(condiciones)}" if condiciones else ""
    sql = f"SELECT * FROM vuelos {where} ORDER BY id ASC"

    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, parametros)
            filas = []
            for row in cur.fetchall():
                item = dict(row)
                item["precio"] = float(item["precio"])
                filas.append(item)
    finally:
        conn.close()

    return JSONResponse(
        status_code=200,
        content={"success": True, "count": len(filas), "data": filas},
    )


@router.get("/{raw_id}")
def obtener_vuelo(raw_id: str):
    vuelo_id = _parsear_id(raw_id)
    if vuelo_id is None:
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "El identificador debe ser un número entero positivo."},
        )

    conn = get_db()
    try:
        with conn.cursor() as cur:
            vuelo = _obtener_por_id(cur, vuelo_id)
    finally:
        conn.close()

    if not vuelo:
        return JSONResponse(
            status_code=404,
            content={"success": False, "message": MENSAJE_NO_ENCONTRADO},
        )

    return JSONResponse(status_code=200, content={"success": True, "data": vuelo})


@router.post("")
async def crear_vuelo(request: Request):
    try:
        body = await request.json()
    except Exception:
        body = None

    resultado = validar_vuelo(body)
    if not resultado["isValid"]:
        return JSONResponse(
            status_code=400,
            content={
                "success": False,
                "message": "Error de validación en los datos enviados.",
                "errors": resultado["errors"],
            },
        )

    datos = resultado["value"]
    conn = get_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM vuelos WHERE codigo = %s", (datos["codigo"],))
            if cur.fetchone():
                return JSONResponse(
                    status_code=400,
                    content={
                        "success": False,
                        "message": "Error de validación en los datos enviados.",
                        "errors": [{"field": "codigo", "message": f"El código {datos['codigo']} ya está registrado."}],
                    },
                )

            cur.execute(
                """
                INSERT INTO vuelos (numero_vuelo, aerolinea, origen, destino, fecha_salida, fecha_llegada,estado,capacidad,precio_base)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    datos["numero_vuelo"],
                    datos["aerolinea"],
                    datos["origen"],
                    datos["destino"],
                    datos["fecha_salida"],
                    datos["fecha_llegada"],
                    datos["estado"],
                    datos["capacidad"],
                    datos["precio_base"],
                    datos["precio_base"],
                ),
            )
            nuevo_id = cur.lastrowid
            conn.commit()
            vuelo = _obtener_por_id(cur, nuevo_id)
    finally:
        conn.close()

    return JSONResponse(
        status_code=201,
        content={"success": True, "message": "vuelo creado correctamente.", "data": vuelo},
    )


@router.put("/{raw_id}")
async def actualizar_vuelo(raw_id: str, request: Request):
    vuelo_id = _parsear_id(raw_id)
    if vuelo_id is None:
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "El identificador debe ser un número entero positivo."},
        )

    conn = get_db()
    try:
        with conn.cursor() as cur:
            if not _obtener_por_id(cur, vuelo_id):
                return JSONResponse(
                    status_code=404,
                    content={"success": False, "message": MENSAJE_NO_ENCONTRADO},
                )

            try:
                body = await request.json()
            except Exception:
                body = None

            resultado = validar_vuelo(body)
            if not resultado["isValid"]:
                return JSONResponse(
                    status_code=400,
                    content={
                        "success": False,
                        "message": "Error de validación en los datos enviados.",
                        "errors": resultado["errors"],
                    },
                )

            datos = resultado["value"]

            cur.execute(
                "SELECT id FROM vuelos WHERE codigo = %s AND id <> %s",
                (datos["codigo"], vuelo_id),
            )
            if cur.fetchone():
                return JSONResponse(
                    status_code=400,
                    content={
                        "success": False,
                        "message": "Error de validación en los datos enviados.",
                        "errors": [{"field": "codigo", "message": f"El código {datos['codigo']} ya está registrado en otro vuelo."}],
                    },
                )

            cur.execute(
                """
                UPDATE vuelos
                   SET numero_vuelo = %s, aerolinea = %s, origen = %s, destino = %s, fecha_salida = %s, fecha_llegada = %s,estado = %s,capacidad = %s,precio_base = %s
                 WHERE id = %s
                """,
                (
                    datos["numero_vuelo"],
                    datos["aerolinea"],
                    datos["origen"],
                    datos["destino"],
                    datos["fecha_salida"],
                    datos["fecha_llegada"],
                    datos["estado"],
                    datos["capacidad"],
                    datos["precio_base"],
                    datos["precio_base"],
                    vuelo_id,
                ),
            )
            conn.commit()
            vuelo = _obtener_por_id(cur, vuelo_id)
    finally:
        conn.close()

    return JSONResponse(
        status_code=200,
        content={"success": True, "message": "vuelo actualizado correctamente.", "data": vuelo},
    )


@router.delete("/{raw_id}")
def eliminar_vuelo(raw_id: str):
    vuelo_id = _parsear_id(raw_id)
    if vuelo_id is None:
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": "El identificador debe ser un número entero positivo."},
        )

    conn = get_db()
    try:
        with conn.cursor() as cur:
            if not _obtener_por_id(cur, vuelo_id):
                return JSONResponse(
                    status_code=404,
                    content={"success": False, "message": MENSAJE_NO_ENCONTRADO},
                )

            cur.execute("DELETE FROM vuelos WHERE id = %s", (vuelo_id,))
            conn.commit()
    finally:
        conn.close()

    return Response(status_code=204)