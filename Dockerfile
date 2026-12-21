FROM python:3.12-slim
WORKDIR /app
COPY server.py index.html styles.css app.js finance.js live.js previous-demo.html owner.html owner.js owner.css manifest.webmanifest sw.js icon-192.png icon-512.png ./
RUN useradd --create-home vyro && mkdir /data && chown vyro:vyro /data
USER vyro
ENV PORT=8000 VYRO_DB=/data/vyro.db
EXPOSE 8000
CMD ["python", "server.py"]
