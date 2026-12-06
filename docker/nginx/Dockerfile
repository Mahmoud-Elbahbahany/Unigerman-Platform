FROM nginx:1.27-alpine

RUN apk add --no-cache openssl curl bash gettext

COPY snippets/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY nginx.conf.template /etc/nginx/nginx.conf.template
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80 443

ENTRYPOINT ["/entrypoint.sh"]
