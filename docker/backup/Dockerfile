# The same mysql image as compose.yaml: mysqldump has to match the server (research.md of C4, R15).
ARG TARGETARCH

FROM scratch AS age-package-amd64
ADD --checksum=sha256:cbe24006683f8eb669266162894b9a522a1af52f2665fbc63a4bb032ed26ac10 https://github.com/FiloSottile/age/releases/download/v1.3.2/age-v1.3.2-linux-amd64.tar.gz /age.tar.gz

FROM scratch AS age-package-arm64
ADD --checksum=sha256:6b8dc4333c53a5a57c9e5834e3a48f92605d7154014cd07269ff3327db5d37f4 https://github.com/FiloSottile/age/releases/download/v1.3.2/age-v1.3.2-linux-arm64.tar.gz /age.tar.gz

# hadolint ignore=DL3006
FROM age-package-${TARGETARCH} AS age-package

FROM mysql:9.7@sha256:e2bde46db6563855d7177adb5f0b57b9dc663f5a20927a90f4259d3312068497 AS age
COPY --from=age-package /age.tar.gz /tmp/age.tar.gz
RUN tar -xzf /tmp/age.tar.gz -C /usr/local/bin --strip-components=1 age/age age/age-keygen

FROM mysql:9.7@sha256:e2bde46db6563855d7177adb5f0b57b9dc663f5a20927a90f4259d3312068497
COPY --from=age /usr/local/bin/age /usr/local/bin/age-keygen /usr/local/bin/
COPY --from=rclone/rclone:1.75.1@sha256:45401ad7410db1d67ffdb58e19059ad20b0d8e0285a60e38bbec55cc1019c7a5 \
    /usr/local/bin/rclone /usr/local/bin/rclone
RUN age --version && rclone version >/dev/null \
    && mkdir -p /spool /state && chown 999:999 /spool /state
COPY --chmod=0755 backup.sh /usr/local/bin/backup.sh
COPY verified-tables.txt /usr/local/share/backup/verified-tables.txt
USER 999:999
ENTRYPOINT ["/usr/local/bin/backup.sh"]
