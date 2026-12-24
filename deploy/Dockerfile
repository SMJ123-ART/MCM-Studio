FROM python:3.13-slim
ENV MCM_CONTAINER=1 PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 MCM_TEAM_DATA=/var/lib/mcm
WORKDIR /srv/mcm
COPY deploy/requirements.txt /srv/mcm/deploy/requirements.txt
RUN pip install --no-cache-dir -r deploy/requirements.txt && mkdir -p /var/lib/mcm && chown 10001:10001 /var/lib/mcm
COPY tribody/ ./tribody/
COPY web/ ./web/
USER 10001:10001
CMD ["python","-m","tribody.team_server"]
