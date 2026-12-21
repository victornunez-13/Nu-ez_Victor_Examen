import math
import re
from datetime import datetime
from typing import Any

ESTADOS = [
    "programado",
    "en_vuelo",
    "aterrizado",
    "cancelado",
]

LIMITS = {
    "numeroVueloLongitud": 6,
    "aerolineaLongitudMin": 2,
    "aerolineaLongitudMax": 60,
    "iataLongitud": 3,
    "precioBaseMaximo": 99999999.99,  
    "capacidadMaxima": 2000,
}


def _es_numero(valor: Any) -> bool:
    return (
        isinstance(valor, (int, float))
        and not isinstance(valor, bool)
        and math.isfinite(valor)
    )


def _parsear_fecha(valor: Any) -> datetime | None:
    if not isinstance(valor, str) or not valor.strip():
        return None
    texto = valor.strip().replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(texto)
    except ValueError:
        for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"):
            try:
                return datetime.strptime(texto, fmt)
            except ValueError:
                continue
    return None


def validar_vuelo(body: Any) -> dict:
    errors = []

    if not isinstance(body, dict):
        return {
            "isValid": False,
            "value": None,
            "errors": [
                {
                    "field": "body",
                    "message": "El cuerpo de la petición debe ser un objeto JSON válido.",
                }
            ],
        }

    # ---------- numero_vuelo ----------
    raw_num = body.get("numero_vuelo")
    numero_vuelo = raw_num.strip().upper() if isinstance(raw_num, str) else ""
    if not numero_vuelo:
        errors.append(
            {"field": "numero_vuelo", "message": "El número de vuelo es obligatorio."}
        )
    elif not re.match(r"^[A-Z]{2}\d{4}$", numero_vuelo):
        errors.append(
            {
                "field": "numero_vuelo",
                "message": "El número de vuelo debe tener 6 caracteres en formato AA1234.",
            }
        )

    # ---------- aerolinea ----------
    raw_aero = body.get("aerolinea")
    aerolinea = raw_aero.strip() if isinstance(raw_aero, str) else ""
    if not aerolinea:
        errors.append(
            {"field": "aerolinea", "message": "La aerolínea es obligatoria."}
        )
    elif (
        len(aerolinea) < LIMITS["aerolineaLongitudMin"]
        or len(aerolinea) > LIMITS["aerolineaLongitudMax"]
    ):
        errors.append(
            {
                "field": "aerolinea",
                "message": f"La aerolínea debe tener entre {LIMITS['aerolineaLongitudMin']} y {LIMITS['aerolineaLongitudMax']} caracteres.",
            }
        )

    # ---------- origen ----------
    raw_origen = body.get("origen")
    origen = raw_origen.strip().upper() if isinstance(raw_origen, str) else ""
    if not origen:
        errors.append({"field": "origen", "message": "El origen es obligatorio."})
    elif not re.match(r"^[A-Z]{3}$", origen):
        errors.append(
            {
                "field": "origen",
                "message": "El origen debe ser un código IATA de 3 letras (ej. UIO).",
            }
        )

    # ---------- destino ----------
    raw_destino = body.get("destino")
    destino = raw_destino.strip().upper() if isinstance(raw_destino, str) else ""
    if not destino:
        errors.append({"field": "destino", "message": "El destino es obligatorio."})
    elif not re.match(r"^[A-Z]{3}$", destino):
        errors.append(
            {
                "field": "destino",
                "message": "El destino debe ser un código IATA de 3 letras (ej. GYE).",
            }
        )
    elif origen and destino == origen:
        errors.append(
            {
                "field": "destino",
                "message": "El destino debe ser distinto del origen.",
            }
        )

    # ---------- fecha_salida ----------
    raw_salida = body.get("fecha_salida")
    fecha_salida_dt = _parsear_fecha(raw_salida)
    if not raw_salida or not isinstance(raw_salida, str) or not raw_salida.strip():
        errors.append(
            {"field": "fecha_salida", "message": "La fecha de salida es obligatoria."}
        )
    elif fecha_salida_dt is None:
        errors.append(
            {
                "field": "fecha_salida",
                "message": "La fecha de salida debe tener un formato de fecha y hora válido.",
            }
        )

    # ---------- fecha_llegada ----------
    raw_llegada = body.get("fecha_llegada")
    fecha_llegada_dt = _parsear_fecha(raw_llegada)
    if not raw_llegada or not isinstance(raw_llegada, str) or not raw_llegada.strip():
        errors.append(
            {"field": "fecha_llegada", "message": "La fecha de llegada es obligatoria."}
        )
    elif fecha_llegada_dt is None:
        errors.append(
            {
                "field": "fecha_llegada",
                "message": "La fecha de llegada debe tener un formato de fecha y hora válido.",
            }
        )
    elif fecha_salida_dt is not None and fecha_llegada_dt <= fecha_salida_dt:
        errors.append(
            {
                "field": "fecha_llegada",
                "message": "La fecha de llegada debe ser posterior a la fecha de salida.",
            }
        )

    # ---------- estado ----------
    raw_estado = body.get("estado")
    estado = raw_estado.strip().lower() if isinstance(raw_estado, str) else ""
    if not estado:
        errors.append({"field": "estado", "message": "El estado es obligatorio."})
    elif estado not in ESTADOS:
        errors.append(
            {
                "field": "estado",
                "message": f"El estado debe ser uno de: {', '.join(ESTADOS)}.",
            }
        )

    # ---------- capacidad ----------
    capacidad = body.get("capacidad")
    if isinstance(capacidad, str) and capacidad.strip() != "":
        try:
            num = float(capacidad.strip())
            capacidad = int(num) if num.is_integer() else num
        except ValueError:
            capacidad = float("nan")

    es_entero = (
        isinstance(capacidad, int) and not isinstance(capacidad, bool)
    ) or (
        isinstance(capacidad, float)
        and math.isfinite(capacidad)
        and capacidad.is_integer()
    )

    if capacidad is None or capacidad == "":
        errors.append(
            {"field": "capacidad", "message": "La capacidad es obligatoria."}
        )
    elif not es_entero:
        errors.append(
            {
                "field": "capacidad",
                "message": "La capacidad debe ser un número entero.",
            }
        )
    elif int(capacidad) <= 0:
        errors.append(
            {
                "field": "capacidad",
                "message": "La capacidad debe ser mayor que cero.",
            }
        )
    elif int(capacidad) > LIMITS["capacidadMaxima"]:
        errors.append(
            {
                "field": "capacidad",
                "message": f"La capacidad no puede superar {LIMITS['capacidadMaxima']} asientos.",
            }
        )
    else:
        capacidad = int(capacidad)

    # ---------- precio_base ----------
    precio_base = body.get("precio_base")
    if isinstance(precio_base, str) and precio_base.strip() != "":
        try:
            precio_base = float(precio_base.strip().replace(",", "."))
        except ValueError:
            precio_base = float("nan")

    if precio_base is None or precio_base == "":
        errors.append(
            {"field": "precio_base", "message": "El precio base es obligatorio."}
        )
    elif not _es_numero(precio_base):
        errors.append(
            {
                "field": "precio_base",
                "message": "El precio base debe ser un número.",
            }
        )
    elif precio_base < 0:
        errors.append(
            {
                "field": "precio_base",
                "message": "El precio base no puede ser negativo.",
            }
        )
    elif precio_base > LIMITS["precioBaseMaximo"]:
        errors.append(
            {
                "field": "precio_base",
                "message": f"El precio base no puede superar {LIMITS['precioBaseMaximo']}.",
            }
        )
    else:
        precio_base = round(float(precio_base), 2)

    is_valid = len(errors) == 0
    return {
        "isValid": is_valid,
        "value": (
            {
                "numero_vuelo": numero_vuelo,
                "aerolinea": aerolinea,
                "origen": origen,
                "destino": destino,
                "fecha_salida": fecha_salida_dt.strftime("%Y-%m-%d %H:%M:%S"),
                "fecha_llegada": fecha_llegada_dt.strftime("%Y-%m-%d %H:%M:%S"),
                "estado": estado,
                "capacidad": capacidad,
                "precio_base": precio_base,
            }
            if is_valid
            else None
        ),
        "errors": errors,
    }