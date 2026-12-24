# syntax=docker/dockerfile:1
FROM node:22.22.2-bookworm AS android-tools

ENV ANDROID_HOME=/opt/android-sdk \
    JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
ENV PATH="${ANDROID_HOME}/cmdline-tools/latest/bin:${ANDROID_HOME}/build-tools/36.0.0:${JAVA_HOME}/bin:${PATH}"

RUN apt-get update \
    && apt-get install -y --no-install-recommends openjdk-17-jdk-headless openssl unzip util-linux \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL --retry 3 https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip -o /tmp/android-tools.zip \
    && echo '7ec965280a073311c339e571cd5de778b9975026cfcbe79f2b1cdcb1e15317ee  /tmp/android-tools.zip' | sha256sum -c - \
    && unzip -q /tmp/android-tools.zip -d /tmp/android-tools \
    && mkdir -p "$ANDROID_HOME/cmdline-tools" \
    && mv /tmp/android-tools/cmdline-tools "$ANDROID_HOME/cmdline-tools/latest" \
    && rm -rf /tmp/android-tools /tmp/android-tools.zip \
    && yes | sdkmanager --licenses >/dev/null

RUN sdkmanager 'build-tools;36.0.0'

FROM android-tools AS build
ENV CI=1
RUN sdkmanager 'platforms;android-36' 'ndk;27.1.12297006' 'cmake;3.22.1' 'cmake;3.30.5'

WORKDIR /work/mobile
COPY mobile/package.json mobile/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked npm ci --no-audit --no-fund

COPY design-system/tokens.json /work/design-system/tokens.json
COPY mobile/ ./
RUN npm test && npm run typecheck

WORKDIR /work/mobile/android
RUN --mount=type=cache,target=/root/.gradle,sharing=locked \
    ./gradlew --no-daemon --max-workers=2 :app:assembleRelease \
    && test -s app/build/outputs/apk/release/app-release-unsigned.apk

FROM android-tools AS apk
COPY --from=build /work/mobile/android/app/build/outputs/apk/release/app-release-unsigned.apk /opt/security-camera/unsigned.apk
COPY --chmod=755 mobile/docker/sign-apk.sh /usr/local/bin/sign-apk
ENTRYPOINT ["/usr/local/bin/sign-apk", "/opt/security-camera/unsigned.apk", "/signing", "/output"]
