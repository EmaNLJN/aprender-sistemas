FROM node:24-alpine@sha256:ebfe2f90462722a7a4de65e91990e97fe0d401c70e0e762c5b53302f905ec1c1 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && QA_CHECKS=web npm test && npm run lint && npm run format:check

# Only the ACME module is taken from nginx.org: installing its package would add a second Nginx (research.md, R5).
# The package is pinned by URL and sha256 because apk fetch only offers the newest version of the repository.
ARG TARGETARCH

FROM scratch AS acme-package-amd64
ADD --checksum=sha256:836f6412307dc8722dd4a43cdb4a7625864d195e8226d2792c41f194f2b326f6 https://nginx.org/packages/alpine/v3.24/main/x86_64/nginx-module-acme-1.30.5.0.4.1-r1.apk /acme.apk

FROM scratch AS acme-package-arm64
ADD --checksum=sha256:67f81b31c128aa5ebd9e7e44b3a20b0a6a393fc5d6481c15c79d7ba1bf099c89 https://nginx.org/packages/alpine/v3.24/main/aarch64/nginx-module-acme-1.30.5.0.4.1-r1.apk /acme.apk

# hadolint ignore=DL3006
FROM acme-package-${TARGETARCH} AS acme-package

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:ed04ec1ff34502c339ee5c3ae3f855442398edc1d05591e2b98981dcbbd20b1e AS acme
# hadolint ignore=DL3002
USER root
ADD --checksum=sha256:ff7cf138acc09f2a5029300ab713fe6a1440605fca72e2bab76a4da9206fec87 https://nginx.org/keys/nginx_signing.rsa.pub /etc/apk/keys/nginx_signing.rsa.pub
COPY --from=acme-package /acme.apk /tmp/acme.apk
RUN apk verify /tmp/acme.apk \
 && mkdir /out && tar -xzf /tmp/acme.apk -C /out usr/lib/nginx/modules/ngx_http_acme_module.so

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:ed04ec1ff34502c339ee5c3ae3f855442398edc1d05591e2b98981dcbbd20b1e
USER root
COPY --from=acme /out/usr/lib/nginx/modules/ngx_http_acme_module.so /usr/lib/nginx/modules/
COPY docker/nginx/public/ /usr/local/share/taller/nginx-public/
COPY --chmod=0755 docker/nginx/public/entrypoint.sh /usr/local/bin/taller-public-entrypoint
# A named volume takes the owner of the image directory it covers: without this, Nginx could not write its state.
RUN mkdir -p /var/lib/taller/acme && chown 101:101 /var/lib/taller/acme && chmod 0700 /var/lib/taller/acme
# A module built for another Nginx version fails here, not at start.
RUN printf 'load_module modules/ngx_http_acme_module.so;\nevents {}\nhttp {}\n' > /tmp/acme-load.conf \
 && nginx -t -c /tmp/acme-load.conf && rm /tmp/acme-load.conf
# The base image brings pages of its own, and Nginx would serve them.
RUN rm -r /usr/share/nginx/html/*
USER 101
COPY docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY docker/nginx/headers.conf /etc/nginx/taller/
COPY docker/nginx/taller.d/ /etc/nginx/taller.d/
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 CMD ["sh", "-c", "wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1"]
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
