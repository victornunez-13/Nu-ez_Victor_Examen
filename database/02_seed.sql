SET NAMES utf8mb4;

INSERT INTO vuelos (numero_vuelo, aerolinea, origen, destino, fecha_salida, fecha_llegada, estado, capacidad, precio_base)
SELECT * FROM (
    SELECT 'LA1450' AS numero_vuelo, 'LATAM Airlines' AS aerolinea, 'UIO' AS origen, 'GYE' AS destino, '2026-12-22 08:00:00' AS fecha_salida, '2026-12-22 08:50:00' AS fecha_llegada, 'programado' AS estado, 180 AS capacidad, 85.50 AS precio_base
    UNION ALL SELECT 'AV1632', 'Avianca', 'GYE', 'UIO', '2026-12-22 10:15:00', '2026-12-22 11:05:00', 'programado', 150, 79.00
    UNION ALL SELECT 'LA1452', 'LATAM Airlines', 'UIO', 'CUE', '2026-12-21 09:00:00', '2026-12-21 09:55:00', 'en_vuelo', 120, 65.00
    UNION ALL SELECT 'AV1640', 'Avianca', 'UIO', 'GPS', '2026-12-21 06:30:00', '2026-12-21 09:00:00', 'aterrizado', 160, 210.00
    UNION ALL SELECT 'IB6454', 'Iberia', 'UIO', 'MAD', '2026-12-23 18:45:00', '2026-12-24 12:15:00', 'programado', 280, 750.00
    UNION ALL SELECT 'CM0210', 'Copa Airlines', 'GYE', 'PTY', '2026-12-21 07:00:00', '2026-12-21 08:55:00', 'aterrizado', 166, 320.25
    UNION ALL SELECT 'LA1460', 'LATAM Airlines', 'CUE', 'UIO', '2026-12-22 14:20:00', '2026-12-22 15:15:00', 'cancelado', 120, 62.50
    UNION ALL SELECT 'AV1680', 'Avianca', 'UIO', 'BOG', '2026-12-21 11:30:00', '2026-12-21 13:10:00', 'en_vuelo', 180, 245.90
    UNION ALL SELECT 'AA0932', 'American Airlines', 'UIO', 'MIA', '2026-12-24 23:55:00', '2026-12-25 04:15:00', 'programado', 200, 480.00
    UNION ALL SELECT 'DL0196', 'Delta Air Lines', 'UIO', 'ATL', '2026-12-25 00:30:00', '2026-12-25 06:10:00', 'programado', 210, 520.00
) AS semilla
WHERE NOT EXISTS (SELECT 1 FROM vuelos);