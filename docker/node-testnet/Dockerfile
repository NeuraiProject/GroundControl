# syntax=docker/dockerfile:1.18
FROM debian:12 AS builder

ARG DEBIAN_FRONTEND=noninteractive
ARG BRANCH=release-0.9.0-Positronic-Beta

RUN apt-get update && apt-get install -y --no-install-recommends \
    autoconf \
    automake \
    autotools-dev \
    bison \
    bsdmainutils \
    build-essential \
    ca-certificates \
    cmake \
    curl \
    g++ \
    gcc \
    git \
    libtool \
    make \
    ninja-build \
    patch \
    pkg-config \
    python3 \
    unzip \
    wget \
    xz-utils \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /root
# Resolve the branch on each build so a cached clone cannot mask a new tip.
ADD --keep-git-dir=true https://github.com/NeuraiProject/Neurai.git?branch=${BRANCH} /root/Neurai

WORKDIR /root/Neurai/depends

# NO_QT=1 — skip building Qt and its transitive deps in depends/. Saves
# ~30-50 min off the build. ZMQ and liboqs are still built by depends/ as
# usual and linked statically into neuraid.
# Retry interrupted transfers and stalled mirrors before falling back.
# depends still verifies the pinned SHA256 of each download.
RUN make HOST=x86_64-pc-linux-gnu NO_QT=1 \
      build_linux_DOWNLOAD='curl --location --fail --connect-timeout 30 --speed-limit 1 --speed-time 45 --retry 5 --retry-all-errors -o' \
      FALLBACK_DOWNLOAD_PATH=https://bitcoincore.org/depends-sources -j$(nproc)

WORKDIR /root/Neurai

RUN contrib/install_db4.sh ../

ENV BDB_PREFIX=/root/db4

RUN ./autogen.sh

# Testnet schedules Seldon at height 10. Pass the verifier built by depends
# explicitly and check the generated Makefile before compiling the node.
RUN set -eu; \
    prefix="$PWD/depends/x86_64-pc-linux-gnu"; \
    archive="$prefix/lib/libneurai_seldon.a"; \
    set --; \
    if [ -f depends/packages/seldon.mk ]; then \
      test -s "$archive" || { echo "Missing Seldon verifier: $archive" >&2; exit 1; }; \
      set -- "--with-seldon=$archive"; \
    fi; \
    CONFIG_SITE="$prefix/share/config.site" ./configure "$@" \
      LIBS="-lm -ldl -lpthread" \
      BDB_LIBS="-L${BDB_PREFIX}/lib -ldb_cxx-4.8" \
      BDB_CFLAGS="-I${BDB_PREFIX}/include" \
      --prefix="$prefix" \
      --enable-cxx \
      --disable-shared \
      --disable-maintainer-mode \
      --disable-tests \
      --disable-gui-tests \
      --disable-bench \
      --with-gui=no \
      --with-pic; \
    if [ -f depends/packages/seldon.mk ]; then \
      grep -Fx "SELDON_ARCHIVE = $archive" src/Makefile || \
        { echo "configure did not enable the Seldon verifier" >&2; exit 1; }; \
    fi

RUN make -j$(nproc) src/neuraid src/neurai-cli

# ── Stage 2: Runtime ───────────────────────────────────────────────────────
FROM debian:12

LABEL chain="testnet"

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY --from=builder /root/Neurai/src/neuraid     /usr/local/bin/neuraid
COPY --from=builder /root/Neurai/src/neurai-cli  /usr/local/bin/neurai-cli
COPY entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chmod +x /usr/local/bin/entrypoint.sh

VOLUME ["/data"]

ENTRYPOINT ["entrypoint.sh"]
