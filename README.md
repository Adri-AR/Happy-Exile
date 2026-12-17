# Happy Exile

Planificador de builds y simulador de crafteo para **Path of Exile 2**, pensado para que se entienda.
Calcula con el motor de Path of Building Community (PoE2) y lo enseña con una interfaz propia, en español e inglés.

![Resumen de una build](docs/resumen.webp)

## Descargar

En [Releases](../../releases/latest) hay dos opciones para Windows 10 u 11 de 64 bits:

| Archivo | Para quién |
|---|---|
| `Happy-Exile-…-instalador.exe` | Se instala sin permisos de administrador y crea accesos directos |
| `Happy-Exile-…-portable.zip` | Se extrae en cualquier carpeta o USB y se abre |

El programa no está firmado, así que Windows puede mostrar «Windows protegió su PC». Pulsa «Más información» y
«Ejecutar de todas formas» solo si lo has descargado de aquí.

Cuando sale una versión nueva, Happy Exile te avisa y se actualiza con un botón. Tus builds están en la carpeta
`datos`, que no se toca al actualizar.

## Qué hace

- Importa y exporta builds con códigos de Path of Building, y guías en el formato oficial del juego (`.build`).
- Explica tu daño, aguante y resistencias, con gráficos y consejos medidos en tu build.
- Estima lo que cuesta tu build con los precios de poe.ninja.
- Te dice qué craftear con lo que te cae: orbes, probabilidad y coste.
- Guarda objetos para probarlos en cualquier build.

![Crafteo](docs/crafteo.webp)
![Gráficos](docs/graficos.webp)

Las probabilidades de crafteo son estimaciones de la comunidad: Grinding Gear Games no publica los pesos reales.

## Para desarrollar

| Carpeta o archivo | Qué es |
|---|---|
| `main.go`, `actualizar.go`, `win_*.go` | Servidor local, precios, archivos, ventana y actualizaciones |
| `motor/puente.lua` | Puente JSON con el motor de Path of Building 2 |
| `motor.zip` | Motor ya empaquetado para Windows |
| `web/` | Interfaz (JavaScript sin dependencias); `crafteo-motor.js` tiene las reglas y el optimizador |
| `datos/` | Datos generados; `pesos.json` tiene licencia propia |
| `instalador/` | Guion del instalador (NSIS) |
| `tools/` | Generación de datos, empaquetado y pruebas |

Compilar con los datos del repositorio (Linux, con Go, Python 3, NSIS y binutils-mingw-w64):

    tools/publicar.sh usuario/repositorio

Regenerar los datos tras un parche del juego (además, gcc, mingw-w64 y los paquetes de Python `pillow`,
`zstandard` y `texture2ddecoder`): actualiza las versiones en `tools/preparar_ext.sh` y ejecuta

    tools/preparar_ext.sh
    tools/compilar.sh usuario/repositorio

Comparar el coste teórico del crafteo con crafteos simulados:

    node tools/probar_crafteo.mjs

### Publicar una versión

1. Cambia el número en `VERSION`.
2. Añade un apartado con ese número en `NOVEDADES.md`: es lo que verá la gente en el aviso.
3. Súbelo a `main`. GitHub compila, crea la versión y todos los Happy Exile avisan de que existe.

## Licencias y créditos

Textos completos en `licencias/`. Motor: Path of Building Community (MIT). Traducciones e iconos: Exiled Exchange 2 (MIT).
Pesos de crafteo (`datos/pesos.json`): POE2_HTC (AGPL-3.0), reunidos de poe2db, Krakenbul y Prohibited Library.
Precios: poe.ninja. Letra: Alegreya (OFL). Datos e imágenes del juego: Grinding Gear Games.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
