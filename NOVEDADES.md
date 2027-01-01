# Novedades

## 1.0.27

- Arreglada la versión web, que no abría ningún código desde la última actualización del motor.
- Nuevo botón «Abrir un archivo (.build)» en el inicio: abre una guía .build, un .xml de Path of Building o un texto con el código.

## 1.0.26

- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:
  - Fix attribute names in .build import (#3220)
  - Add Undying Hate and Heroic Tragedy support (#3194)
  - Fix Enduring Legacy requiring "Banner Planted" config (#3221)
  - Remove more removed mods from Kulemak ring (#3219)
  - Fix trader resulting in a too complex search (#3216)
  - Update the exporter and crafting controls to prevent invalid modifier combinations (#3215)
  - Fix Satiated to grant damage gained as extra Physical (#3214)
  - Fix character import removing equipment from other item sets (#3211)
  - Exclude path-connected nodes from Entwined Realities test (#3212)
  - Keep Trade Query Options when reopening the Trade popup for the same item (#3210)
  - Show the active ascendancy's nodes in the center of the tree (#3218)
  - Fix quality on skills granted by items (#2577)
  - Increase max stat increase to 10x for trader (#3202)
  - Add ascendancy flavour text (#3203)
  - Fix line splitting on consecutive \n\n in statdesc and StatDescriber (#3205)
  - Fix Charm Effect per empty Charm slot being ignored (#3156)
  - Fix some minion skills always using their level 1 values (#3159)
  - Fix secondary skill attack multipliers at 100% base damage (#3198)
  - Add support for Ambushing modifiers (#2770)
  - Add support for Lunaris Boosted from Crescent Daggers (#3196)
  - Fix critical-hit bonuses applying to non-critical ailments (#3182)
  - Parse Surpassing chance to Pierce a target (#2775)
  - ci(spellcheck): harden config fetch and bump action versions (#3153)
  - Fix import of Prospero's Coins from the AssassinCoins inventory (#3139)
  - Fix lucky block only applying to melee block (#3142)
  - Fix default attacks attaching to wrong weapon (#3143)

## 1.0.25

- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:
  - Fix trader searches for shields and quarterstaves (#3108)
  - Fix Leylines' buff not applying more damage (#2751)

## 1.0.24

- Aviso «Calculando…» cuando el motor tarda en responder (cambiar objetos, runas, árbol…) y «Cargando runas…» en Equipo.

## 1.0.23

- Las runas en Equipo ahora caben en el recuadro: desplegable ajustado y el efecto debajo.

## 1.0.22

- Ahora se ven y se pueden cambiar las runas de cada pieza en Equipo (un desplegable por hueco), y el daño se recalcula al momento.

## 1.0.21

- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:
  - Fix Spectre Spirit reservation costs for 1.0 (#3133)
  - Fix iron will and grip definitions being swapped (#3105)
  - Update Rage loss and delay to Poe2 values(#2910)
  - Fix support-granted skills losing a level if supported skill is above 40 (#3118)
  - Add support for Commanding Rage's Minion Attack Speed (#3095)
  - Add missing Spectre skills for Faithful Archer, Cultist Archer and Surgical Experimentalist (#3200)
  - Fix various outdated PoE1 details (#3168)
  - Add support for Growing Peril (#3163)
  - Allow explicit zero for Demon Form stacks and Sacrificial Flame (#3162)
  - Add support for Blessing of the Moon tree node (#3174)
  - Update Soul Eater cap to 50, add TotemPlacementSpeed, and parse 1.0 wordings (#3158)
  - Add support for Satiated tree mods (#3151)
  - Fix path to hidden notables not allowing deallocation of unnecessary nodes (#3190)
  - [pob1-port] Fix hover on calc page for ES/Ward when there is global stat but 0 from gear (#2596)
  - Fix passives staying allocated near an unallocated Keystone with Entwined Realities (#3160)
  - fix: clear skill tooltip when hovering nodes without stats (#3149)
  - Fix Crystalline Phylactery jewel effect not applying (#3154)
  - Fix Kalandra ring, corrupted mods, and limbs not counting for affinities (#3104)

## 1.0.20

- Árbol de pasivas: ya sale la ascendencia Abyssal Lich de la Bruja. Usa los nodos de la Lich y cambia el nombre y el efecto de algunos, y el árbol los muestra según la que elijas.

## 1.0.19

- Equipo: al probar un arma ya se puede equipar en Arma 1 o Arma 2 aunque tengas activo el segundo juego de armas.
- Al cambiar de objeto se mantiene la misma habilidad principal. Antes, si el objeto anterior daba una habilidad propia (como Anchor Drop del Tidebreaker), al quitarlo la principal pasaba a ser otra y el daño salía mucho más bajo.

## 1.0.18

- Simulador de crafteo: ahora reconoce los modificadores especiales de Verisium y de sangre (por ejemplo «Grants Skill: Purity of Lightning»). No se pueden fabricar con orbes, así que se muestran aparte y no cuentan en el cálculo, en lugar de salir como «No reconozco».

## 1.0.17

- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:
  - Fix various 0.28.0 issues (#3074)
  - Reduce peak RAM usage when calculating path power (#3071)
  - Release 0.28.1 (#3076)
  - Fix spelling of evadable

## 1.0.16

- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:
  - Update 1.0.1 passive tree nodes (#3066)
  - Fix Bejewelled 2H Sword Jewel and Rune sockets (#3067)
  - Add support for various unique lines (#3049)
  - Add support for Craving Slaughter notable (#3044)
  - Add Skittering Stone minion (#3042)
  - Add support for Waistgate's flask slot modifier (#3041)
  - Show DPS for Infernal Step (#3028)
  - Fix crashes when managing linked loadouts (#3026)
  - Add support for Enduring Legacy and Ezomyte Standard (#3024)
  - Update generic Exposure to 30% (#3057)
  - Fix Full DPS calculations with Hollow Palm Technique (#3065)
  - Fix Full DPS calculations losing Charm Slots and Spirit from equipment (#3064)
  - Fix Parry to make attacks non-evadeable, fix Pin tooltip (#3060)
  - Preserve crossbow skill mana cost when paired ammo skill has no cost (#2878)
  - Inherently triggered skills without own cost have no cost (#3047)
  - Fix default curse values applied by items (#3046)
  - Fix Time-lost Jewels with reduced and increased effect (#3023)
  - Fix incorrect Full DPS previews for builds that scale with the number of allocated passives (#3020)
  - Fix Shield Darkness Enthroned not working properly (#3019)
  - Fix skill level modifiers not applying to item-granted skills without a gem (#3048)
  - Add support for Radiant Grief and Blackflame (#3011)
  - [credit rntsza] Generalize hit frequency mappings for skills that hit at fixed intervals (#3010)
  - Fix recalculation bug on skill gem page when dropdown is closed and no skill gems were selected (#3005)
  - Keep pasted granted skill sections implicit (#3001)
  - Fix Swift Affliction I & II, and Acute Affliction duration penalty being applied twice (#2999)
  - Add socketLimit to trap base template (#2996)
  - 1.0.1 Skill export.  Fixes #3068
  - Fix skills incorrectly missing or having dual wield double hits (#2995)
  - Add support for Indomitable Will and fix threshold breakdowns (#2993)
  - Fix Avg Burst ignoring main hand and double hits (#2989)

## 1.0.15

- Motor de cálculo actualizado a la última versión de Path of Building 2 (automático). Cambios recientes de PoB2:
  - Fix issue form labels not matching repo labels (#2902)
  - Fix several tree-related bugs by exporting from the game data (#2833)
  - Update Discord names
  - Fix Perforate, Pestilent Volley, and Ice Nova descriptions (#2926)
  - Show selected travel attributes in build planner notes (#2913)
  - Add support for a few new 1.0 skills (#2822)
  - Fix more skills (#2937)
  - Fix flaky test (#2920)
  - Fix some incorrect 1.0 support stat mappings (#2914)
  - Fix minimum light stun chance being too high (#2934)
  - Add support for some 1.0 uniques (#2876)
  - Track Blazing Critical separately from recent critical hits (#2932)
  - Add support for Parry damage per ev/armour on shield (#2863)
  - Fix Flameblast hit rate calculation (#2861)
  - Fix offhand modifier sorting and previews across item and weapon sets (#2860)
  - Add support for Pale Sovereign's Demand (#2854)
  - Add 1.0 Bloodmarked mods (#2873)
  - Jump to node when clicking calcs breakdown tree cell (#2834)
  - Add support for Imminent Doom trigger (#2923)
  - Fix Loyalty stacking additively (#2944)
  - Add Surpassing aftershock chance for Slam skills and cap Earthquake's Aftershock by its limit (#2535)
  - Fix nodes keeping weapon set colour after undo (#2943)
  - Add Necrotic Poison, Toxic Growth mods, Plague Bearer support (#2779)
  - Remove quest config options (#2951)
  - Export anoint recipes for preview passive tree (#2890)
  - Update unique item templates for PoE2 1.0 (#2726)
  - Update mod parsing for "enemies you <verb> have ..." (#2378)
  - Remove L from icon (#2965)
  - Add source league to new uniques (#2966)
  - Add support for Inspiring Leader banner elemental resistances (#2949)

## 1.0.14
- Emboscada: en Situación de combate hay dos opciones nuevas, «¿Atacas desde una emboscada?» y «Oscuridad gastada». La primera activa las mejoras «con habilidades de emboscada» del árbol y los objetos (daño, crítico) y los efectos de las habilidades al emboscar; la segunda suma proyectiles en Whirling Blades. El empalamiento y algunos efectos sueltos (Marchitar, Sangre corrupta) siguen sin calcularse.

## 1.0.13
- Arreglo del daño en habilidades con veneno o sangrado que se usan de una en una (por ejemplo Viper Strike): el número principal ahora cuenta el golpe más el veneno, como "Daño por uso". Antes solo salía el golpe y parecía muy bajo.

## 1.0.12
- En Equipo hay una casilla "Mismas armas en los dos juegos de armas", como el bloqueo del juego: cambiar un arma la cambia en los dos juegos. Al desmarcarla, cada juego queda con su copia.

## 1.0.11
- Al comparar árboles puedes cambiar entre tres vistas con un botón: Cambios, Mi árbol (sin marcas) y Su árbol (el de la otra build, solo para mirar).

## 1.0.10
- Comparar árboles es más claro: cada cambio lleva un símbolo (− quitar, + añadir con el color de su juego de armas, y etiquetas como N → II para mover).
- Nuevos botones Todos / Quitar / Añadir / Mover que apagan el resto del árbol y llevan la cámara a esos nodos.
- Botón "Siguiente cambio" para ir de uno en uno.
- Ya no se dibujan los caminos de la otra build, para que no se confundan con los tuyos.

## 1.0.9
- Al comparar árboles, cada punto que cambia lleva un aro partido: la mitad izquierda es lo que tienes tú y la derecha lo que tiene la otra build (gris punteado = no lo tiene, dorado = normal, rojo/verde/azul = set de armas I/II/III).
- El panel de comparación lista qué quitar, qué añadir y qué mover entre normal y sets, con botón "Ver" y "Igualar mi árbol a este".
- Los caminos de la otra build salen con el color de su set.

## 1.0.8

- Al comparar árboles, los nodos que te faltan salen con aro turquesa a rayas y los que te sobran con aro rosa a rayas, para no confundirlos con los colores de los juegos de armas (que siguen en continuo: I rojo, II verde, III azul).

## 1.0.7

- Juegos de armas con los mismos colores que en el juego: I en rojo, II en verde (y III en azul). Los nodos, los caminos entre nodos y la vista previa al pasar el ratón toman el color del juego que tengas elegido.
- Las casillas I y II de las habilidades también llevan su color.

## 1.0.6

- Árbol: ahora distingues los puntos normales de los de cada juego de armas (I y II). Eliges dónde van los nodos nuevos, ves los contadores de cada uno y los nodos de un juego salen con un aro de color.
- Habilidades: cada habilidad indica en qué juego de armas se usa (I, II), como en el juego, y avisa si no se puede usar con las armas que llevas.
- Habilidades: puedes elegir con qué juego de armas se calcula todo (daño, defensas…), usando sus armas y sus nodos del árbol.

## 1.0.5

- Botón «Volver a lo guardado» para quitar todos los cambios hasta el último guardado (avisa antes de hacerlo).
- En Equipo, la «Tienda» de cada hueco: buscas únicos con su precio de poe.ninja y ves cuánto costaría hacer una pieza rara parecida a la tuya, con acceso al crafteo y al comercio.
- Al comparar builds se comparan las gemas de apoyo habilidad por habilidad, y puedes ponerte las que te faltan.
- Al comparar árboles, los nodos que te sobran salen en rojo (y los que te faltan en azul), y hay un botón para volver a la comparación.
- Arreglado el árbol: muchas conexiones curvas se dibujaban como líneas rectas que no existen.
- En Habilidades (modo Sencillo) ya se ven las habilidades que da la ascendencia, y se actualizan al cambiar de ascendencia.

## 1.0.4

- Al craftear ves las estadísticas del objeto (daño, defensas, requisitos) y cambian según los modificadores que elijas.
- En «Probarlo» hay botones para deshacer y rehacer el último paso.
- Al pasar el ratón por un material (orbes, augurios, esencias, huesos) sale lo que hace.
- El hueso de abismo ofrece tres modificadores al azar y eliges uno (con Ecos abisales puedes ver otros tres una vez).
- Paso 3: nuevas «Otras maneras de hacerlo» (sin augurios, sin esencias, solo orbes básicos…), calculadas en segundo plano.
- Las recetas ahora cuentan con el augurio de exaltación superior (dos modificadores a la vez) y con los augurios de señor del abismo en armas y joyería. En «Probarlo» también está el de tallado.
- Se quitan de las recetas los augurios de Coronación, que ya no existen.

## 1.0.3

- La opción de Momentum en «Situación de combate» ahora está en español y se llama «Te mueves al lanzar (Momentum)».

## 1.0.2

- En «Gemas compatibles» ya se puede buscar una gema por su nombre.

## 1.0.1

- El crafteo reutiliza la búsqueda mientras no la cambies: pasar del paso 2 al 3 y volver ya no recalcula, y el paso 3 se va adelantando mientras miras el 2.
- El botón «atrás» (en la web y el móvil) vuelve a la portada desde Crafteo y desde cualquier sección.
- La espera del crafteo muestra el tiempo y en qué fase va.
- Si pegabas un objeto mientras terminaba un cálculo, el texto podía borrarse; arreglado.

## 1.0.0

- Happy Exile pasa a ser la versión 1.0.
- Al abrir una build aparece un indicador de «Abriendo la build…» mientras carga.

## 1.10.2

- El crafteo ya no se queda «Calculando…» cuando pides muchos modificadores a la vez: con seis modificadores pasa de más de un minuto a unos 10 segundos, y con cuatro o cinco es casi instantáneo.

## 1.10.1

- El apartado de sugerencias ahora es una línea discreta en el pie de la portada.

## 1.10.0

- Portada nueva: arriba, la última build que abriste («Sigue donde lo dejaste») con su daño, aguante y vida, y al lado el crafteo, con los últimos objetos que miraste para retomarlos de un clic.
- Un solo recuadro para pegar lo que sea: un código de build, un enlace de pobb.in o un objeto del juego. Happy Exile sabe qué es y te lleva a la build o al crafteo.
- Tus builds, de la más reciente a la más antigua, con sus cifras y cuándo las abriste. Borrar está ahora en el menú «⋯».
- Arriba se ve la liga y cuándo se actualizaron los precios.
- Nuevo apartado para enviar sugerencias o avisar de fallos por correo.

## 1.9.1

- Crafteo: los modificadores fracturados salen con un candado como «fijados»: siempre cuentan como conservados y no se pueden desmarcar ni cambiar de nivel.

## 1.9.0

- Crafteo nuevo, paso a paso: 1) tu objeto, 2) qué quieres, 3) cómo hacerlo y 4) probarlo sin gastar. Las dos entradas de antes («Me ha caído un objeto» y «Quiero copiar uno») son ahora una sola.
- El recuadro para pegar el objeto está abierto desde el principio y se lee solo al pegarlo.
- En cada modificador eliges qué niveles te valen con una tira de números (1 es el mejor). Puedes marcar varios, aunque no vayan seguidos, y la probabilidad se recalcula al momento.
- «o…»: junta modificadores para que te valga cualquiera de ellos, por ejemplo resistencia al frío o al rayo. Sube mucho la probabilidad.
- El botón «atrás» (y el de tu móvil) vuelve al paso anterior del crafteo; desde el primero, a la sección anterior.

## 1.8.6

- Pantallas grandes y ultra panorámicas: el contenido ya no se estira de lado a lado; queda en una columna centrada cómoda de leer. El árbol de pasivas sigue usando todo el ancho, y Gráficos y Situación de combate aprovechan algo más de espacio.
- Consejos: en pantallas anchas, «Arregla esto primero» y «Cambios que puedes hacer ya» salen uno al lado del otro.

## 1.8.5

- Móvil: en Precio, el total sale arriba del todo.
- Móvil: en el árbol, el panel de puntos y ascendencia empieza plegado abajo; tócalo para abrirlo.
- Todas las ventanas tienen una ✕ para cerrarlas, siempre a la vista, y en el móvil los botones de abajo no se pierden al desplazarte.
- Versión web: el botón «atrás» del móvil o del navegador cierra la ventana abierta o vuelve a la sección anterior, en vez de salir de la página.

## 1.8.4

- Versión web en el móvil, con un diseño propio: barra de arriba compacta (deshacer, guardar y un menú con lo demás), menú de secciones desplegable y pantallas a una columna.
- Árbol de pasivas en pantallas táctiles: se amplía con dos dedos; un toque enseña qué hace el nodo y otro toque lo coge o lo quita. El panel va abajo y se puede ocultar.
- El README explica que Happy Exile funciona en el navegador y en el móvil.

## 1.8.3

- Árbol de pasivas: la ascendencia sale en el centro del árbol, como en el juego, con su ilustración de fondo.
- Nuevo apartado «Ascendencia» en el árbol: eliges la tuya pulsando su retrato, ves los puntos usados (de 8) y qué nodos de ascendencia te dan más daño o aguante, medidos en tu build.
- Precio: se aclara que lo de precio seguro ya está incluido en el total aproximado.

## 1.8.2

- Consejos va más rápido: se calcula por partes (ves cada parte en cuanto está), se recuerda si vuelves sin haber cambiado nada, y se adelanta solo cuando dejas la build quieta un momento.
- Cada cambio en la build tarda menos: el motor ya no dibuja por dentro el árbol de pasivas, que no se ve.
- Versión web: arranca alrededor de un 20 % más rápido y enseña una ventanita con el progreso de la carga.
- Versión web: la primera vez guarda en el navegador el motor ya preparado (unos 70 MB, se borra solo al actualizar); las siguientes visitas está listo en menos de 2 segundos en vez de 4-5.

## 1.8.1

- Precio: ahora se ve en grande el precio aproximado de toda la build y, en pequeño, lo que está asegurado con precio de mercado. Los objetos sin precio exacto se estiman por los más parecidos, así que ya no queda ninguno vacío.

## 1.8.0

- **Versión web**: Happy Exile funciona también en el navegador, sin descargar nada, gratis y para todo el mundo. Todo se calcula en tu propio navegador; las builds se guardan en él (usa «Compartir» para tener copia).
- Los precios de la versión web se actualizan solos cada hora.
- El motor de Path of Building 2 se revisa cada día y se actualiza solo cuando cambia de verdad.
- La gema «Rabia interior» ya da Furia: aparece la casilla «Furia que mantienes» en Situación de combate.
- En «Cantidades» ya puedes escribir el número a mano, y al bajar a 0 ya no salta al valor por defecto.

## 1.7.2

- La ventana de apoyos se llama ahora «Gemas compatibles»: salen todas directamente, cada una con lo que sube o baja el daño a la derecha.
- Si la habilidad no hace daño por sí sola (auras, rabia de sangre…), el porcentaje es el cambio en el daño de tu habilidad principal.

## 1.7.1

- «Mejores apoyos» ahora enseña todas las gemas de apoyo compatibles, aunque no suban el daño: ves cuánto sube o baja cada una y puedes probar lo que quieras. Hay una casilla para ver solo las que suben el daño.

## 1.7.0

- Gemas meta (Cast on Critical, Invocaciones…): ahora puedes meter habilidades dentro, solo las que acepta cada gema, y el daño que se calcula es el de la habilidad que lanza. Se ve cada cuánto salta.
- El daño convertido se enseña en el tipo final: con Call of the Brotherhood el daño de rayo pasa a hielo en los gráficos, y se explica debajo.
- Revisados los objetos únicos: varias líneas que el motor no leía (Rathpith Globe, Veilpiercer, Death's Harp, The Blood Thorn, Seeing Stars…) ahora cuentan en el cálculo.
- Precios: elige la liga y, si la que tenías ya terminó, pasa sola a la actual. El precio puesto a mano es de cada liga. Pulsando un objeto se abre la web de comercio oficial con la búsqueda ya rellena.
- El total distingue lo confirmado de lo que es solo una estimación de crafteo.
- Solo se puede abrir una vez: abrirlo de nuevo trae al frente la ventana que ya tienes, y una segunda pestaña o ventana lo avisa.

## 1.6.1

- Abrir el programa varias veces ya no abre varias ventanas: trae al frente la que tienes.
- El motor usa bastante menos memoria, con un tope, y cede el paso a los demás programas.
- Si el programa o el PC se cerró de golpe, la siguiente vez se abre sin usar la tarjeta gráfica. También se puede elegir en Ajustes.
- Ya no se pide a Windows que refresque todos los iconos al arrancar.

## 1.6.0

- Happy Exile avisa cuando hay una versión nueva y se actualiza solo con un botón. Tus builds y objetos se conservan.
- Ahora hay instalador, además de la versión portable.

## 1.5.0

- Tres temas de color nuevos: Brasa, Caos y Pergamino.

## 1.4.0

- Guías de Maxroll y Mobalytics con el formato oficial del juego (.build), y comparación con tu build.
- Los objetos crafteados se guardan y se prueban en Equipo.

## 1.3.0

- Crafteo de objetos que te han caído, con recomendaciones sencillas y baratas.

## 1.1.0

- Interfaz más visual, gráficos, consejos y precios aproximados para los objetos raros.

## 1.0.0

- Primera versión.
