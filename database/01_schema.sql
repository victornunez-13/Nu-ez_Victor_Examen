CREATE TABLE vuelos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero_vuelo VARCHAR(6) NOT NULL UNIQUE,
    aerolinea VARCHAR(60) NOT NULL,
    origen CHAR(3) NOT NULL,
    destino CHAR(3) NOT NULL,
    fecha_salida DATETIME NOT NULL,
    fecha_llegada DATETIME NOT NULL,
    estado ENUM('programado', 'en_vuelo', 'aterrizado', 'cancelado') NOT NULL DEFAULT 'programado',
    capacidad INT NOT NULL,
    precio_base DECIMAL(10, 2) NOT NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (origen <> destino),
    CHECK (fecha_llegada > fecha_salida),
    CHECK (capacidad > 0),
    CHECK (precio_base >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;