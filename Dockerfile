# The Spring Boot backend (backend/), with the game's classes it builds in (src/java/main:
# Song, Note, Queue...). Built from the repo root so both folders are in the context.
#   docker build -t rythm-backend .
#   docker run -p 8080:8080 -e YOUTUBE_API_KEY=... rythm-backend

FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
COPY backend/.mvn backend/.mvn
COPY backend/mvnw backend/pom.xml backend/
# Dependencies first, so code changes don't download them again.
RUN cd backend && sh ./mvnw -B -q dependency:go-offline
COPY backend/src backend/src
COPY src/java src/java
RUN cd backend && sh ./mvnw -B -q -DskipTests package && cp target/backend-*.jar /src/app.jar

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=build /src/app.jar app.jar
# Starting fast (a sleeping free server wakes on the first visit): the jar unpacked (classes load
# quicker than from a jar inside a jar), then one training start (it stops as soon as the app is
# ready) leaves an ahead-of-time cache of the classes it loaded and linked (Java 25, JEP 483/514).
# Measured: about 4.6 s to start before, about 2.1 s with both.
RUN java -Djarmode=tools -jar app.jar extract --destination /app/run && rm app.jar
WORKDIR /app/run
# The JVM's settings, in one place so the training start and the real one match (the java launcher
# reads JDK_JAVA_OPTIONS in both; a cache saved under other settings is refused: with the heap left
# to a share of the build machine's memory, Java turned compressed pointers off there and every
# Render start loaded classes the slow way, ~36 s).
# Sized for Render's free instance, 512 MB for the whole process, not just the heap. Measured with
# the real bank and 300 live runs (PlayController.MAX_RUNS): 90 MB of heap in use after a GC, and
# about 100 MB outside the heap (classes, compiled code, threads). A 384 MB heap plus that went over
# 512 MB once traffic filled it (Render restarted the server), so: a 256 MB heap, capped class and
# code space, the serial collector (the leanest; one CPU picks it anyway), and glibc held to two
# malloc arenas (each thread's own 64 MB arena is the usual way a Java container outgrows its limit).
# Out of memory, the server exits and Render restarts it, rather than limping on half-broken.
# On a bigger instance raise -Xmx (about half the instance's memory).
ENV JDK_JAVA_OPTIONS="-Xmx256m -XX:+UseSerialGC -XX:MaxMetaspaceSize=128m -XX:ReservedCodeCacheSize=64m -XX:+ExitOnOutOfMemoryError" \
    MALLOC_ARENA_MAX=2
RUN SONGS_FILE=/tmp/training/songs.json java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar app.jar && rm -rf /tmp/training
# Render (and most hosts) set PORT; the app listens on it (8080 if unset).
ENV PORT=8080
EXPOSE 8080
# JDK_JAVA_OPTIONS as in the training start (the cache is only used with a matching setup).
CMD ["java", "-XX:AOTCache=app.aot", "-jar", "app.jar"]
