FROM maven:3.9-eclipse-temurin-25-alpine AS build

WORKDIR /workspace
COPY pom.xml .
RUN mvn -B -ntp dependency:go-offline
COPY src ./src
RUN mvn -B -ntp package -DskipTests

FROM eclipse-temurin:25-jre-alpine AS runtime

RUN apk add --no-cache wget \
    && addgroup -S app \
    && adduser -S -G app app
WORKDIR /app
COPY --from=build --chown=app:app /workspace/target/gestion-contable-0.0.1-SNAPSHOT.jar /app/app.jar

ENV SERVER_PORT=8080
EXPOSE 8080
USER app

HEALTHCHECK --interval=10s --timeout=3s --start-period=35s --retries=5 \
  CMD sh -c 'wget -q -O /dev/null http://127.0.0.1:${PORT:-${SERVER_PORT:-8080}}/api/health || exit 1'

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
