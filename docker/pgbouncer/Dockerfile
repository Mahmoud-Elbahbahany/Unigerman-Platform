FROM alpine:3.19

RUN apk add --no-cache pgbouncer postgresql-client bash su-exec

COPY pgbouncer.ini /etc/pgbouncer/pgbouncer.ini
COPY entrypoint.sh /entrypoint.sh

RUN chmod +x /entrypoint.sh && \
    mkdir -p /var/log/pgbouncer /var/run/pgbouncer && \
    chown -R postgres:postgres /etc/pgbouncer /var/log/pgbouncer /var/run/pgbouncer

EXPOSE 6432

ENTRYPOINT ["/entrypoint.sh"]
