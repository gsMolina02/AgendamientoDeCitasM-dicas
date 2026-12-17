ARG IMAGEN_PYTHON=python:3.12-slim
FROM ${IMAGEN_PYTHON}

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY reportes/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY reportes/app ./app

EXPOSE 4004

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "4004"]
