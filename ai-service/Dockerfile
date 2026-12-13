FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /srv
COPY requirements-chat.txt .
RUN pip install --no-cache-dir -r requirements-chat.txt uvicorn==0.30.6

COPY app ./app
COPY data/sop ./data/sop

ENV PYTHONUNBUFFERED=1
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
