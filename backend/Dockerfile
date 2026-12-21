FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py db.py validators.py ./
COPY routes/ ./routes/

CMD ["python", "main.py"]