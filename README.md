# Nuñez_Victor_Examen
# Pasos para la ejecución del proyecto 
## 1. Construir y levantar todos los servicios
``docker compose up --build -d``
## 2. Verificar el estado y revisar los registros
``docker compose ps``


``docker compose logs -f``
## 3. Salir de los registros con Ctrl+C y, al terminar, detener el sistema
``docker compose down``
# Variables de entorno para conectar la base de datos
```
MYSQL_ROOT_PASSWORD=root123
MYSQL_DATABASE=productos_db
MYSQL_USER=admin
MYSQL_PASSWORD=admin123
DB_PORT=3306
```
