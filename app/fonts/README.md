# Fuentes del sitio

Descargadas de Google Fonts el 2026-12-05 (subconjunto **latino**, U+0000–00FF,
que incluye á é í ó ú ñ ü ¿ ¡). Son las versiones **variables**: un solo
archivo cubre todos los pesos.

| Archivo | Familia | Pesos | Licencia |
|---|---|---|---|
| `sora-latin-var.woff2` | Sora | 100–800 | SIL Open Font License 1.1 |
| `inter-latin-var.woff2` | Inter | 100–900 | SIL Open Font License 1.1 |
| `jetbrains-mono-latin-var.woff2` | JetBrains Mono | 100–800 | SIL Open Font License 1.1 |

La OFL permite usarlas y redistribuirlas en un sitio web.

**Por qué están acá y no en `next/font/google`:** esa opción las baja de Google en
cada build, y a veces Google responde distinto y el build falla. Así le pasó
al deploy de producción del 2026-12-05. Guardadas en el repo, el build no
depende de nadie.

Para actualizar una: pedir el CSS a
`https://fonts.googleapis.com/css2?family=<Familia>:wght@<rango>&display=swap`
con un user-agent de Chrome, copiar la URL del bloque `/* latin */` y
reemplazar el archivo. Al cambiar un archivo, cambiarle también el nombre
(`…-v2.woff2`), así no queda en la caché la versión vieja.
