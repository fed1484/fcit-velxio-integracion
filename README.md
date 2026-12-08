# fcit-velxio-integracion

**Español** · [English](#english)

Adaptaciones de la Fundación Ciencia, Ingeniería y Tecnología (FCIT) para usar el editor [Velxio](https://github.com/davidmonterocrespo24/velxio) dentro de un marco (iframe) de una plataforma educativa. Este repositorio **no contiene Velxio**: contiene solo las piezas propias que se agregan a su servicio.

## Programa base

- Velxio, de David Montero Crespo, software libre bajo GNU AGPLv3: <https://github.com/davidmonterocrespo24/velxio>
- Versión usada: imagen `ghcr.io/davidmonterocrespo24/velxio@sha256:5d673722f66cf2c5c8cef1fe4a04421a7d88fd863a7a266f8661ff269b3b3bc5`, construida desde el commit [`3aba596b8243398e27f4a70ca6f77426f70bab4f`](https://github.com/davidmonterocrespo24/velxio/tree/3aba596b8243398e27f4a70ca6f77426f70bab4f) (24 de octubre de 2026). Ese es el código fuente exacto de Velxio que se ejecuta; su código no se modifica.

## Qué contiene

| Archivo | Para qué sirve |
|---|---|
| `nginx/noc-bridge.js` | Script que el proxy inyecta en la página del editor. Solo actúa dentro de un marco y solo obedece al documento que lo contiene. Permite exportar e importar el proyecto (`.vlx`) sin que la persona maneje archivos, oculta algunas partes de la interfaz y muestra el aviso de licencia con el enlace a este repositorio. |
| `nginx/velxio-proxy.conf` | Configuración de nginx que sirve Velxio, inyecta el script y los estilos, oculta las tarjetas publicitarias del editor en línea, exige un pase corto firmado por la plataforma (`secure_link` de nginx) y limita las conexiones del simulador ESP32. |
| `nginx/noc-pase-secreto.inc.ejemplo` | Ejemplo del archivo de secreto que el proxy lee para validar el pase corto que entrega la plataforma (el real no se publica). |
| `docker-compose.yml` | Cómo se despliega Velxio junto con el proxy. |

## Licencia

Estos archivos se publican bajo **GNU AGPL-3.0-or-later** (ver `LICENSE`), con copyright de la Fundación Ciencia, Ingeniería y Tecnología (FCIT). El programa se ofrece **sin garantía**. Este repositorio es el código fuente correspondiente de las adaptaciones; el de Velxio está en el enlace de arriba. Este proyecto no está afiliado ni respaldado por el autor de Velxio.

---

## English

Adaptations by Fundación Ciencia, Ingeniería y Tecnología (FCIT) to run the [Velxio](https://github.com/davidmonterocrespo24/velxio) editor inside an iframe of an educational platform. This repository **does not contain Velxio**; it holds only the pieces added to its service.

**Base program.** Velxio, by David Montero Crespo, free software under GNU AGPLv3. Version used: image `ghcr.io/davidmonterocrespo24/velxio@sha256:5d673722f66cf2c5c8cef1fe4a04421a7d88fd863a7a266f8661ff269b3b3bc5`, built from commit [`3aba596b8243398e27f4a70ca6f77426f70bab4f`](https://github.com/davidmonterocrespo24/velxio/tree/3aba596b8243398e27f4a70ca6f77426f70bab4f) (24 October 2026). Velxio's own code is not modified.

**Contents.** `nginx/noc-bridge.js` (script injected into the editor page: project export/import through `postMessage`, hides some interface items, shows the licence notice), `nginx/velxio-proxy.conf` (nginx configuration that serves Velxio, injects the script and styles, and hides the online-editor advertisement cards, requires a short signed pass issued by the platform using nginx `secure_link`, and caps ESP32 simulator connections), `nginx/noc-pase-secreto.inc.ejemplo` (example of the secret file the proxy reads; the real one is not published), `docker-compose.yml` (deployment).

**Licence.** Published under **GNU AGPL-3.0-or-later** (see `LICENSE`), copyright Fundación Ciencia, Ingeniería y Tecnología (FCIT). Provided **without warranty**. This repository is the corresponding source of the adaptations. Not affiliated with or endorsed by the author of Velxio.
