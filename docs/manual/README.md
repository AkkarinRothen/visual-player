# Manual de Visual Player

Visual Player te ayuda a ambientar una partida de rol con imágenes, personajes, música y efectos. Una persona dirige desde el **Control Remoto** y el grupo mira la **Pantalla de Escena**, también llamada **Mesa**.

No necesitás saber programación. Cuando un paso diga «tocá», también podés hacer clic con el mouse.

**Primera edición · 2 de septiembre de 2026.** Comprobamos en dos pestañas del navegador local el inicio, la conexión por código y el cambio de escena mediante Preparación y Publicar Todo. Las demás instrucciones se basan en los controles revisados del proyecto y siguen pendientes de sus recorridos completos. Las pruebas en dispositivos físicos y de audio real también están pendientes. Podés consultar el alcance en el [registro de revisiones](REVISIONES.md).

## Elegí lo que querés hacer

- [Preparar tu primera partida](#primeros-pasos).
- [Crear y preparar escenas sin conectar una Mesa (Taller)](#taller-preparacion).
- [Entender En Vivo, Preparación y Publicar](#publicar).
- [Consultar todas las funciones por tarea](#catalogo).
- [Crear una campaña, escenas y personajes](#campanas).
- [Ambientar y organizar la escena](#ambientar).
- [Mostrar diálogos y documentos](#narracion).
- [Dirigir un combate](#combate).
- [Preparar momentos y accesos rápidos](#momentos).
- [Gestionar preparaciones y reutilizar sesiones](#biblioteca).
- [Continuar la historia entre partidas](#continuidad).
- [Guardar, exportar y recuperar](#guardar).
- [Resolver problemas habituales](#problemas).
- [Entender las palabras de la app](#glosario).

<a id="primeros-pasos"></a>

## Tu primera partida

### 1. Prepará los dispositivos

Necesitás tener acceso a la app en el dispositivo que usará quien dirige y en el que verá el grupo. Por ejemplo: un celular como control y una tablet como pantalla.

- **Misma versión recomendada:** Procurá usar la misma versión en ambos dispositivos. Si conectás un control actualizado (ej. v1.1.0) con una Mesa rezagada (v1.0.0), la app te mostrará un **Aviso de compatibilidad** en la barra superior advirtiendo de diferencias de protocolo o de funciones avanzadas no soportadas por la Mesa, para evitar desincronizaciones en la partida.
- **Actualizar en Android sin perder datos y aviso de nueva versión:** Al abrir el Lobby, Visual Player comprueba automáticamente si existe una nueva versión disponible (también podés tocar **Buscar actualización** en el pie del inicio). Cuando aparezca el aviso **Nueva actualización disponible**, tocá **Descargar APK** e instalalo **directamente sobre la versión existente sin desinstalarla**. De esta forma, el sistema operativo conserva intactas todas tus campañas, sesiones, notas y fichas de personajes. Si desinstalás la app antes de actualizar, Android eliminará la base de datos interna.
- **Adaptación a celulares y tablets:** En celulares, los controles se adaptan verticalmente con una barra de navegación inferior cómoda para usar con el pulgar. En **Modo Simple**, el visor 16:9 permanece **fijo arriba** (con botón **Plegar** en la barra rápida y **Mostrar visor** para volver a abrirlo, por si necesitás ver listas largas). En el celular solo se desplaza la lista de tarjetas: la cabecera, el visor y la barra rápida quedan quietos. La barra rápida está abajo, al alcance del pulgar: en vertical, entre las tarjetas y la barra de emergencia; en horizontal, al pie de la columna del mapa. En pantallas altas usa dos filas (**Cartel** y el título arriba); en celulares chicos y en horizontal es una sola fila que se desliza de costado, y al tocar el título el campo se agranda para escribir cómodo. Además de **Cartel** incluye **Efectos**, la búsqueda, **Plegar** y los efectos activos mientras alternás abajo en 1 toque entre **Mapas** y **Personajes** sin scrollear, con respuesta táctil (vibración sutil en Android), botón **Galería** para proyectar fotos del teléfono en 1 toque y **modo horizontal automático en 2 columnas** al girar el celular. Al abrir **Efectos** en vertical, el panel ocupa el lugar de las tarjetas: deslizalo para llegar a **Relámpago**, **Sacudir** y **Guardar en mapa**, y tocá **Efectos** otra vez para volver a la lista. En **Modo Completo**, las pestañas **FX** y **Mesa** están a los costados de la barra de emergencia cuando el celular está en vertical, y el estado de la Mesa se ve ahí como un ícono verde (conectada) o rojo (sin Mesa). En **Modo Completo**, la barra inferior reúne **En Vivo**, **Escena**, **Combate**, **Momentos** y **Más**; dentro de **Más** se abre una hoja inferior deslizable con **Herramientas de mesa**, **Notas y dados** y **Campaña**. En tablets horizontales y escritorios (desde 960 px), el **Panel Modular** y la consola se organizan en dos columnas para mantener el escenario 16:9 fijo a la izquierda mientras desplazás las tarjetas o el inspector a la derecha, ocultando la miniatura duplicada de la cabecera para ganar altura útil. La interfaz respeta los recortes de cámara frontal (*notch*) y las barras del sistema operativo (*áreas seguras*).
- **Herramientas del mapa en el celular:** Tocá la **llave inglesa** en la esquina superior derecha del mapa para abrir las herramientas: vista de jugador, cuadrícula, ping, niebla, integrar imagen, maximizar y, en **Modo Completo**, formaciones y áreas de efecto. Al elegir una, el grupo se cierra solo; formaciones y áreas de efecto abren antes su propio menú. La herramienta que queda encendida (por ejemplo, el ping) sigue a la vista para que la apagues con un toque. En tablet y computadora los botones se ven todos, como siempre.
- **Restablecer pide confirmación:** En **Mapa y escena**, el primer toque en **Restablecer** muestra **¿Confirmar?** y no cambia nada. Tocá otra vez para volver a la visibilidad preparada de la escena. Si no tocás, se cancela solo en unos segundos.
- **Vista previa en Combate:** En el celular, tocá **Ver vista previa** arriba de los controles de Combate para abrir la escena a pantalla completa.
- **Barra de emergencia en el celular:** Con el celular en vertical, está debajo del contenido y encima de la navegación inferior. En horizontal, dentro del **Panel Modular**, los botones pasan a una columna en el borde izquierdo y no tapan las tarjetas. Al preparar un **Blackout**, el botón queda quieto y resaltado para que puedas confirmarlo con el segundo toque. Se oculta mientras escribís si la app detecta el teclado en pantalla.
- **Pantalla activa sin bloqueos (Wakelock):** Mientras estés dirigiendo en el Control Remoto, la app mantiene la pantalla encendida de forma continua para que el teléfono no se apague ni se bloquee por inactividad a mitad de una escena o combate.
- **Conexión inteligente, reconexión automática y ahorro de datos:** Visual Player guarda en caché las imágenes enviadas a la tablet para no volver a transmitir el mapa o los avatares al mover personajes, pintar niebla o cambiar luces (ahorrando más del 95 % de datos). Si se corta el Wi-Fi o bloqueás el celular, al volver la señal o despertar la app se reconecta y resincroniza sola. El aviso **Sin Mesa** o **Reconectando…** de la cabecera aparece solo si el corte dura más de un segundo y medio. Si el celular se apaga o la app se cierra de golpe, la tablet deja de mostrar **Master Conectado** en unos 20 segundos; cuando volvés a entrar desde el celular se enlaza de nuevo sin tocar la tablet. Además, desde **Diagnóstico de Conexión** (tocando el indicador de red de la cabecera) podés ver el consumo real y el ahorro en vivo, usar **Reconectar desde cero** o activar el **Modo Ahorro de Datos (4G / Hotspot)** para comprimir mapas nuevos a 1280 px WebP cuando jugás con datos móviles.
- **Botón Atrás de Android:** En dispositivos móviles, el botón o gesto Atrás nativo no cierra la app de golpe. Sigue un orden seguro: primero cierra el teclado virtual si estás escribiendo, luego cancela arrastres o cierra paneles y ventanas emergentes (incluyendo los formularios de combate y previsualizaciones), y finalmente pide confirmación antes de salir al menú inicial tanto en el Control como en la Pantalla de Escena.
- **Compartir el acceso de la sala:** En **Mostrar Código QR y PIN**, tocá **Compartir enlace** para enviar el acceso mediante la hoja nativa de Android. En navegador, si no hay hoja de compartir disponible, el enlace se copia automáticamente.
- **Cambios rápidos durante la partida:** En la pestaña **En Vivo**, usá **Acciones rápidas** para activar con un toque **Relámpago**, **Sacudir**, **Cartel**, **Ambiente** y **Sonidos**. Tocá **Más** y luego **Herramientas de mesa** para abrir acciones secundarias como **Iluminación**, **Cámara y escena**, **Mostrar recurso** y **Música ambiental**. La hoja inferior se puede arrastrar hacia abajo, tocar afuera para cerrarla o elegir una acción.
- **Modo Partida y Tema de consola:** Tocá **Modo mesa** (esquina inferior derecha; con el celular en horizontal y en **Modo Simple**, esquina inferior izquierda) para abrir la consola flotante. Desde ahí podés activar **Pantalla activa**, **Pantalla completa**, **Ocultar controles** para despejar la vista y elegir el **Tema de consola** (**Obsidiana y Oro**, **Grimorio Carmesí**, **Arcano Cian** o **Alto Contraste** para salas muy iluminadas; también accesible desde `Ctrl+K`). Aunque ocultes los controles, el botón **Mesa** permanece visible para recuperarlos. Tocá **Salir del Modo Partida** al terminar.
- **Editar durante la partida:** En el control clásico de **En Vivo**, tocá **Mover personajes** dentro de **Editar escena en vivo** para abrir el editor táctil. Cuando la cabecera indica **Cambios en directo**, cada movimiento, ajuste, alta de NPC, cambio de fondo o cuadrícula se refleja automáticamente en la Mesa; tocá **Listo** al terminar. En **Preparación**, los cambios siguen aislados hasta que los publiques.
- **Escenas recientes y deshacer:** La vista **Sesión** conserva hasta cinco escenas usadas recientemente con sus miniaturas. Tocá una para volver a esa ubicación siguiendo el modo actual (**En Vivo** o **Preparación**). Después de una acción rápida, usá **Deshacer** si necesitás corregirla.
- **Panel Ahora / Después:** En la vista **Sesión**, **Ahora · En Mesa** indica la escena que está viendo el grupo y **Después · Preparado** muestra el borrador siguiente. Si hay cambios pendientes, podés tocar **Publicar** o **Descartar** directamente desde ese panel.
- **Controles según el contexto:** Durante un combate, el bloque **Contexto actual** muestra la ronda y el combatiente activo, con botones **Anterior**, **Siguiente turno** y **Ver combate**. Fuera del combate muestra el próximo paso sugerido y permite **Preparar siguiente** o **Buscar escena**.
- **Diseño compacto en Android:** En teléfonos, la cabecera deja solo la campaña, conexión y previsualización táctil; los modos y pestañas se manejan desde el panel de Sesión. Las ventanas se abren dentro de la pantalla y su contenido se desplaza internamente.
- **Modo Simple (Mapas y Personajes) y Modo Completo:** En la barra superior del Control Remoto tenés el selector **Simple | Completo** (inicia en **Simple** de forma predeterminada y recuerda tu elección) y, cuando la Mesa está conectada, el botón **Reenviar escena a la Mesa** junto al indicador de red para sincronizar de inmediato ante cualquier desfasaje. En **Simple**, la interfaz deja solo lo esencial para dirigir con mapas y personajes: el visor 16:9 con cuadrícula, **Ping láser** (para señalar puntos del mapa al grupo con un anillo luminoso y selector rápido de 3 colores —*Ámbar*, *Rojo* y *Cian*—, manteniendo presionado el mapa medio segundo con el dedo sin cambiar de modo, o `Alt+Clic` en PC), **Niebla de Guerra rápida** (opaca para jugadores y semitransparente para el DM, con modos **Revelar** y **Tapar**, pinceles `Peq`/`Med`/`Gra` y memoria automática por cada mapa al cambiar de escena), `+ Imagen`, Zoom (con doble toque en el mapa para acercar `1.8x` en ese punto o volver a `100%`, y paneo arrastrando el fondo del mapa), selector rápido de mapas y barra contextual al tocar un personaje (**Mover al tocar**, **Destacar / Spotlight**, **Espejo**, **Ocultar/Mostrar**, **Enfocar cámara** y ajuste fino con flechas del teclado en PC), la barra de **Cartel** + buscador (`Ctrl+K`), las tarjetas **Mapa y escena** (con botón de 1 toque **Mapa entero / Llenar** y botón **Galería** con aviso `Enviando…`) y **Personajes en mesa** (con botón **Solo mapa / Mostrar PJ**, estrella **Destacar / Spotlight** y tira **Sumar al mapa en 1 toque**), y dos pestañas (**Mapas y Personajes** y **Campañas**; en celular la barra inferior muestra **Mapas**, **Escena** y **Campañas**). Cuando necesites **Combate**, **Ambiente**, **Audio**, **Momentos**, **Preparación / Borradores**, **Notas**, **FX / Dados** o **Vista Clásica**, tocá **Completo** para recuperar todas las herramientas en 1 toque.
- **Encuadre privado del DM:** En el visor del Panel Modular, acercá o desplazá el mapa para inspeccionar una zona. Tocá **Mostrar encuadre en Mesa** para enviar ese encuadre a los jugadores cuando la Mesa esté conectada.
- **Panel Modular unificado como vista predeterminada:** Al abrir la pestaña principal (**Sesión**), Visual Player inicia directamente en el **Panel Modular** tanto en escritorio (2 columnas: escenario 16:9 fijo a la izquierda con barra rápida debajo + tarjetas de control a la derecha) como en celular/tablet. Si preferís el formulario tradicional, podés alternar con 1 toque a **Vista Clásica** (en el selector superior) y volver en cualquier momento con el botón **Panel Modular**. En **Vista Clásica**, **Cambiar Mapa / Escenario** incluye flechas anterior/siguiente (`Alt+←` / `Alt+→`), buscador (> 4 mapas) y **Nuevo mapa**, y debajo cuenta con **Imágenes en el mapa** (botón **+ Imagen al mapa**, arrastrar y soltar, tamaño `-`/`+`, capa **Fondo** / **Medio** / **Frente**, ocultar, duplicar, promover a fondo y **Guardar en mapa**). Además, `Ctrl+K` (o el botón `Ctrl+K` bajo el visor) abre la paleta rápida para saltar a cualquier mapa desde cualquier pestaña.
  Al arrastrar una imagen al escenario en cualquiera de los dos paneles, se aplica el original completo y se guarda en **Mi Biblioteca** para reutilizarla. Si el optimizador no está disponible, se intenta guardar igualmente el archivo original; si falla el guardado, la imagen se agrega al mapa y aparece un aviso.
- **Editor de escena en el celular:** Al tocar **Editar escena**, el editor ocupa toda la pantalla. El escenario 16:9 se muestra completo y permanece fijado arriba mientras desplazás las capas y controles; las figuras y tokens se mantienen dentro de sus bordes para que puedas verlos enteros. **Deshacer**, **Cerrar** y **Listo** permanecen abajo. Con el celular en horizontal, la escena queda a la izquierda y los controles se desplazan a la derecha. Mientras el editor está abierto no se ven la barra inferior ni los botones de emergencia: tocá **Listo** para volver a tenerlos. En **Cambios en directo** podés tocar y arrastrar NPCs y ver el resultado en la Mesa sin una publicación adicional.
- **Herramientas de mesa en el celular:** En la barra inferior tocá **Más** y luego **Herramientas de mesa**. Desde esa hoja inferior podés moverte por las pestañas **Publicar**, **Escena**, **Partida** y **Sistema**. Ahí podés cambiar entre **En vivo** y **Preparación**, publicar o descartar cambios, abrir escena y cámara, acceder a recursos, combate, historial, presets, diagnóstico y **Modo Partida**.
- **Acceso directo a Escena:** La barra inferior también incluye **Escena**. Tocá ese botón para abrir directamente el editor táctil y mover personajes, cambiar el fondo u ordenar la composición durante la mesa.
- **Añadir NPC desde la escena:** Dentro del editor táctil, la sección **Añadir NPC** muestra personajes de la campaña en una tira horizontal. Tocá uno para incorporarlo y dejarlo seleccionado; después arrastralo al lugar deseado.
- **Cambiar el fondo desde la escena:** En el editor táctil, tocá **Cambiar Fondo**. Podés elegir un recurso guardado, importar una imagen del dispositivo o usar una URL. En **Cambios en directo** se refleja automáticamente en la Mesa; en **Preparación** queda pendiente hasta publicar el borrador.
- **Modo "Hoy juego" — Partida en vivo rápida (Celular y Tablet):** En teléfonos y pantallas táctiles, la vista **Sesión** inicia de forma predeterminada en **Hoy juego**, una interfaz enfocada en la velocidad y el control con una sola mano:
  1. **Estado en Mesa (LIVE):** Muestra la escena proyectada actualmente con su miniatura, el distintivo verde pulsante **En Mesa**, el número de figuras presentes y botones rápidos de alternancia para el **Cartel (ON/OFF)** y la **Música (ON/OFF)**.
  2. **Transición Rápida (Ahora vs Próxima):** Incluye un carrusel táctil de escenas de campaña para preparar el siguiente escenario con un toque sin alterar la pantalla del grupo, y un botón primario de gran tamaño: **«ENVIAR A LA MESA AHORA»** con confirmación visual (ACK) de entrega. Si deseás cancelar la preparación, contás con el enlace **Descartar**.
  3. **Favoritos inteligentes por escena:** Barra táctil horizontal que prioriza automáticamente los atajos relevantes para la escena actual: NPCs presentes en pantalla (con atajo para enfocarlos), macros cinemáticos relacionados y escenas siguientes sugeridas (distinguidas con la etiqueta *Sugerido*), seguidas por los favoritos globales del director.
  4. **Control rápido de combate:** Si el combate está inactivo, ofrece el botón **Iniciar Combate**. Cuando la batalla está activa, indica la ronda y el combatiente en turno, con botones **◀ Ant** y **Sig ▶** para rotar la iniciativa y **Fin** para cerrarla rápidamente.
  5. **Acciones de ambientación de 1 toque:** Acceso directo para el pulgar a **Relámpago**, **Sacudir pantalla**, alternar **Cartel** y abrir el panel completo de **Combate**.
  6. **Dock de emergencia persistente:** Ubicado al alcance de la mano con **Mute Total** (silencia todo el audio de inmediato), **Blackout** (con doble toque de protección para evitar apagados accidentales) y **Parar Momento** (si hay una secuencia cinemática ejecutándose).
- **Panel de Control Modular e Inspector:** Segunda opción del selector de sesión, recomendada cuando necesitás interactuar directamente sobre las figuras del escenario:
  1. **Escenario 16:9 persistente y barra rápida:** Ubicado en la columna izquierda fija en escritorio (y arriba en celular/tablet) sin recortes ni doble desplazamiento vertical, muestra fielmente lo que ve la Mesa. Arriba a la izquierda, si la campaña tiene varios mapas, aparece un selector rápido con flechas (**Mapa anterior** / **Mapa siguiente**, también accesibles con `Alt+←` / `Alt+→`). Abajo a la izquierda contás con el **control rápido de Cámara / Zoom** (`-`, porcentaje/reinicio `100%`, `+`, rueda `Ctrl + scroll` y flechas de paneo + reinicio cuando el zoom supera 100%). Podés tocar directamente cualquier figura o imagen integrada para seleccionarla o arrastrarla suavemente para reubicarla en directo con **snapping magnético inteligente** (se imanta a las casillas si la cuadrícula está encendida, o a la línea de suelo de los compañeros si está apagada). También podés **arrastrar y soltar uno o varios archivos de imagen** directamente sobre el escenario 16:9 (o pegar una imagen con `Ctrl+V`) para integrarlos al mapa en el punto exacto; esas imágenes se guardan en **Mi Biblioteca** con el original completo para volver a usarlas. Arriba a la derecha contás con el conmutador de **Cuadrícula táctica**, el botón **Integrar imagen al mapa** (icono de imagen con `+`), el botón de **Formaciones rápidas** (icono de destello), el botón de **Plantillas de área de efecto (AoE)** (icono de llama, para proyectar y ajustar en vivo **Bola de Fuego 20 ft**, **Cono de Frío 30 ft**, **Telaraña 20 ft** o **Relámpago 60 ft**, moverlas con flechas, rotarlas `+45°` y limpiarlas con **Limpiar AoE**) y el botón para **Maximizar / Pantalla completa**. Justo debajo del visor 16:9 se ubica la **Barra rápida del escenario** con interruptor **Cartel** + título editable al vuelo, **Relámpago**, **Sacudir**, **Música / Pausa**, accesos **FX / Dados** y **Recursos** en escritorio (reemplazando las solapas laterales móviles para no tapar el visor) y botón **Ctrl+K** para abrir la paleta de mapas y herramientas.
  2. **Módulos simultáneos con filtro rápido:** En la parte superior de la columna derecha tenés una barra fija de píldoras (**Todo**, **Mapa**, **PJ**, **Ambiente**, **Audio** y **Combate**) para saltar o filtrar cualquier sección al instante sin scrollear:
     - **Mapa y escena:** Muestra la carátula, nombre y estado del mapa activo; incluye **Guardar** (para guardar en 1 toque el fondo, encuadre, zoom, imágenes integradas, personajes, clima, iluminación, grilla y audio de la mesa dentro del escenario actual), **Editar** (para abrir el **Estudio de Escena**), **+ Imagen** (para sumar pistas, cartas, objetos o superposiciones desde el dispositivo, la biblioteca o una URL; conservar el original está activado al cargar desde el dispositivo), **Galería** (subida directa en 1 toque con estado `Enviando…`; el fondo se conserva en **Mi Biblioteca** con su original completo), **Subir Fondo**, **Escenas**, **Mapa entero / Llenar** y (en Modo Completo) **Transición**. Si el escenario tiene **Estados / Variantes** preparadas (*Día*, *Noche*, *Incendio*, etc.), aparecen como píldoras táctiles para alternar entre **Base** y cualquiera de ellas en 1 toque. Debajo ofrece un carrusel de **Cambio rápido de mapa** de 1 toque con flechas anterior/siguiente, botón **`↩ Anterior`** (`Alt+B`) para volver al último mapa proyectado, estrella **`★`** en cada miniatura para fijar favoritos al principio (más distintivos con la cantidad de variantes o imágenes preparadas), selector de transición (**`Suave`** · **`Corte`** · **`Negro`**), botón **Nuevo** y filtro de búsqueda cuando hay más de 4 mapas. Al cambiar de escenario, Visual Player guarda automáticamente los cambios hechos en la escena anterior y restaura todas las condiciones e imágenes preparadas del escenario elegido sin tener que volver a configurar nada. Si una escena antigua o la ficha de un personaje apunta a una miniatura, al cargar la campaña o seleccionarla Visual Player intenta usar el original de **Mi Biblioteca** cuando está disponible. También intenta recuperar el original al restaurar una sesión, un borrador, un punto de control o un preset de escena guardado. Cuando hay **Imágenes integradas en el mapa**, las lista con ojo para ocultar/mostrar, papelera para quitar, toque para abrir el **Inspector de imagen en el mapa** (con **grilla visual 3×3 de 9 zonas predeterminadas**, **4 presets rápidos** —*Tarjeta Izq.*, *Tarjeta Der.*, *Esquina Mini* y *Destacado*—, botón **Fija / Libre** para bloquear su posición y evitar arrastres accidentales, arrastre sincronizado en vivo, tamaño, opacidad, posición libre con guías sutiles de zona, **Colocar al tocar** y ajuste con flechas del teclado, rotación con reinicio `0°`, espejo, profundidad **Fondo** / **Medio** / **Frente**, botón **Reset** en 1 toque, **Duplicar**, **Usar como fondo** y **Quitar del mapa**) y el botón **Guardar en mapa** para conservarlas en la escena de campaña al cambiar de mapa.
     - **Revelado gradual:** en **Imágenes integradas en el mapa**, tocá **Revelar siguiente** para mostrar una imagen oculta por vez, siguiendo el orden que preparaste en **Estudio de Escena → Imágenes**. También podés tocar el ojo de una imagen concreta para elegir cuál revelar. Al volver a una escena, se conserva el avance.
     - **Personajes en mesa:** Carrusel horizontal de figuras con retrato, nombre y subtítulo, más el botón **+ Nuevo NPC** al final del carrusel para crear y colocar una nueva figura al instante. Cada figura tiene un botón con forma de ojo para alternar al instante entre **Visible** y **Oculto**. Al tocar la tarjeta de cualquier figura, la zona inferior pasa fluidamente al **Inspector de personaje**.
     - **Ambiente:** Selector de los 6 climas en 1 toque (**Off**, **Lluvia**, **Tormenta**, **Niebla**, **Nieve**, **Cenizas**, **Luciérnagas**; tocar el clima activo lo apaga), botón **Sin efectos** en la cabecera para limpiar clima y luz en 1 toque, barra de **Intensidad** (0-100%) y paleta de círculos de color para aplicar tintes lumínicos (*Natural*, *Noche*, *Místico*, *Luna de sangre*, *Antorchas* o *Atardecer*; volver a tocar el tono activo regresa a *Natural*). Además, desde la barra rápida bajo el visor (**`⚡ Efectos`**, disponible también en Modo Simple) podés ver los efectos activos como píldoras con `×` para quitar cualquiera al instante, tocar **Sin efectos**, cambiar el ambiente completo del mismo mapa en 1 toque o guardar esos efectos en el mapa.
     - **Audio:** Mini-reproductor con título de pista, botones de anterior, reproducir/pausar y siguiente, deslizador de volumen en vivo (0-100%) y sección **Capa ambiental** para superponer un ambiente procedural independiente sin Internet (**Off**, **Lluvia**, **Viento**, **Hoguera**, **Taberna** o **Mazmorra**) con su propio deslizador de volumen mientras suena la música.
     - **Combate en curso:** Cuando el combate está activo, la tarjeta modular se expande con el avatar del combatiente en turno, su iniciativa, barra de salud interactiva con estado **Malherido** (<50% HP), botones de impacto rápido para el pulgar (`-1`, `-5`, `-10`, `+5`), carrusel de condiciones elementales, temporizador de turno, botón para **Enfocar en mesa** y botón **Siguiente turno**. Si el combate está inactivo, ofrece el botón directo **Iniciar Combate**.
  3. **Inspector contextual de personaje:** Al tocar una figura, los módulos se reemplazan por su ficha de edición rápida: muestra su avatar con anillo luminoso, nombre, botón **Fija / Libre** para bloquear su posición contra arrastres accidentales, interruptor **Visible en mesa**, controles de **Tamaño** (`-`/`+`), presets rápidos (**Mini** 0.25x para encajar en casillas, **Peq** 0.6x, **Med** 1.0x, **Gra** 1.4x, **Enor** 1.9x) y deslizador continuo ampliado desde **15%** hasta **250%** (permitiendo miniaturas reales sin topes artificiales), selector de **Formato visual** (**Auto**, **Standee**, **Token** para forzar individualmente si se proyecta como figura completa o ficha circular), fila de **Estado rápido** en 1 toque (*Herido*, *Caído*, *Veneno*, *Aturdido*, *Concentración*), interruptor **Silueta misteriosa** (para proyectarlo oculto y revelarlo en vivo), **Capa / Orden** (`▲`/`▼`), botón **Hablar…** para abrir de inmediato la ventana de globos de diálogo (JRPG / cinemáticos), botón **Editar Ficha**, botón **Espejo** para reflejar la figura, botón **Duplicar** en 1 toque y botón **Volver al panel modular** para regresar. El escalado se calcula en unidades proporcionales a la altura del escenario, de modo que una figura al 100% ocupa la misma proporción visual tanto en un teléfono pequeño como en una pantalla 4K.
  4. **Lienzo táctico móvil, Tokens VTT y Formaciones Rápidas:**
     - **Menú de Formaciones Rápidas:** Al tocar el botón de destellos junto a la cuadrícula, se despliegan acciones táctiles inmediatas: **Fila de Batalla (JRPG)** (alinea héroes a la izquierda mirando a la derecha y enemigos a la derecha mirando a la izquierda con tamaño proporcionado a la cantidad de combatientes), **Alinear a Cuadrícula** (centra todas las figuras en sus casillas más cercanas), **Distribuir en Línea** (reparte a los personajes horizontalmente con separación uniforme) y **Ajustar Tamaño a Casilla** (escala automáticamente las figuras para encajar de forma óptima en 1 celda del mapa).
     - **Modo Tokens VTT:** Al activar la **Cuadrícula táctica**, tanto en tu control como en la pantalla de la Mesa los personajes se convierten en fichas circulares tácticas (tokens) con código de bando (verde para aliados, rojo para enemigos, amarillo para neutrales), nombre compacto inferior y barra de vida de un vistazo si están en combate. Al arrastrar un token, una línea punteada y un badge flotante indican la distancia en celdas y pies (`1 celda = 5 ft`); al soltarlo, se imanta al centro de la casilla.
  5. **Solapas y Cajones Laterales Rápidos (Edge Drawers táctiles con el pulgar):** Dos pestañas semi-translúcidas en los bordes de la pantalla a media altura (al alcance del pulgar) permiten desplegar paneles emergentes instantáneos sin tapar la partida ni requerir menús engorrosos:
     - **Solapa izquierda (⚡ FX):** Abre el cajón de efectos en vivo y dados de mesa. Incluye impactos dramáticos de un toque (**Relámpago**, **Sacudir pantalla**, **Apagón / Luz** con runa de emergencia y **Cartel de escena** narrativo), botonera de **Sonidos Rápidos (SFX)** procedimentales con latencia cero (Espada, Fuego, Hechizo, Trueno, Campana, Rugido, Puerta) y un **Tirador de Dados Rápidos** (**d4**, **d6**, **d8**, **d10**, **d12**, **d20**, **d100**) que reproduce un sonido de dado y muestra el resultado en un badge flotante al instante. Permite encadenar múltiples efectos sin cerrarse y se oculta tocando fuera o en la solapa.
     - **Solapa derecha (📂 Mesa / Recursos):** Abre el cajón de gestión rápida de la sesión. Brinda acceso directo con un toque a los **Favoritos del DM**, buscador de **Packs instalados**, carrusel de **Escenas de campaña** con miniaturas y distintivo de la escena activa en Mesa, lista de **Personajes de biblioteca** para invocarlos al escenario mediante el botón `+`, y accesos a **Notas de sesión** y **Diario de revelaciones**. En **Packs instalados**, escribí parte del nombre o etiqueta y filtrá por **Todo**, **Fondos**, **Personajes**, **Tokens** o **Assets**. Tocá un resultado para aplicarlo de inmediato: los fondos cambian la escena en vivo, los personajes/tokens se invocan en la Mesa y los assets se colocan como objetos visibles. Al usar un recurso, invocar un personaje, cambiar de escena o disparar un favorito, el cajón se repliega automáticamente para devolver al director de inmediato a la acción.
  6. **Cambios en directo e instantáneos:** Todos los controles aplican sus cambios en tiempo real a la Mesa conectada mediante WebRTC, sin necesidad de pulsar un botón de publicar.
  7. **Alternancia de vista:** Mediante las tres pestañas superiores (**Hoy juego**, **Panel Modular** y **Consola Clásica**) situadas en la parte superior de la sesión, podés alternar en cualquier momento entre la velocidad de un toque, la edición táctil del escenario y la consola detallada de preparación y borradores.
- **Últimas acciones:** El **Centro de Partida** muestra las cuatro acciones más recientes, indicando si fueron **En Vivo** o **Borrador**, la escena relacionada y la hora. Tocá **Ver historial completo** para revisar o restaurar un punto anterior.

Para este primer recorrido, usá conexión a Internet. El funcionamiento sin Internet y la conexión local de Android quedan pendientes de una guía comprobada en dispositivos reales. Si vas a usar imágenes o sonidos mediante enlaces, esos enlaces también deben poder abrirse desde los dispositivos.

Podés empezar con las escenas y personajes de la campaña de demostración que carga la app. Para crear tus propios recursos, tené a mano una imagen de fondo y un retrato de personaje; la música es opcional.

### 2. Abrí la pantalla del grupo

1. En el dispositivo que verá el grupo, abrí Visual Player.
2. En **Pantalla de Escena**, tocá **Abrir nueva Pantalla** para crear una sala nueva, **Reabrir última sala (`VP-XXXX`)** si se cerró la anterior, o escribí un código existente en **Reabrir PIN** y tocá **Reabrir** para volver a transmitir exactamente con el mismo PIN que ya tiene el Control Remoto.
3. Si actualizás la pestaña (`F5`), la Pantalla conserva automáticamente su código en la dirección (`?role=display&room=VP-XXXX`). Además, desde la propia pantalla de espera podés tocar **¿Se cerró tu sala? Reabrir con código anterior** o elegir cualquier sala desde el **Historial de salas recientes** en el inicio (tanto para **Abrir Pantalla** como para **Conectar Control**).
4. Esperá a que aparezca el código de sala, con un formato parecido a `VP-ABCD`, y dejá esta pantalla abierta mientras conectás el control.
5. **Si usás una tablet como Pantalla de Escena:** en la tarjeta **Pantalla de Escena** podés marcar **Abrir siempre como Pantalla en esta tablet** para que al abrir la app arranque proyectando directamente tu última sala sin tocar nada; y en tu celular tenés el botón **Reconectar a mi Tablet (`VP-XXXX`)** arriba del todo en **Control Remoto** para enlazar en 1 toque. El visor de tu celular se escala automáticamente a la **proporción real de tu tablet** (`16:10`, `4:3` o `16:9`) sobre el mismo lienzo lógico `1920×1080` para que personajes, props y carteles se vean 1:1 igual que en la tablet; además contás con el conmutador **`En Mesa` / `Solo DM`** en el HUD de Zoom (para que acercar en tu celular también acerque en la tablet o quede solo en tu pantalla) y el botón **Vista Jugador** (icono de monitor) para ver exactamente la imagen limpia que ven los jugadores (con niebla opaca, sin controles y reflejo de Blackout). En la barra superior de la Pantalla (y también desde tu celular) tenés el botón **Rotar 180°** (útil si el cable de carga queda del lado incómodo) y **Bloquear Mesa** para ocultar los controles y evitar toques accidentales de los jugadores (se desbloquea con **triple toque rápido**). Además, en el celular verás la confirmación **✓ En Tablet** cuando la escena ya está proyectada y un aviso si la **batería de la tablet baja del 15%**. El aviso **Activar sonido** aparece discreto en la esquina inferior izquierda de la tablet y podés cerrarlo con `×` si jugás sin música. Al subir fotos desde la **Galería** del celular, la app las optimiza automáticamente antes de enviarlas a la tablet y reenvía el estado al desbloquear tu teléfono.

**Resultado esperado:** aparece la sala con su código y un QR, que es la imagen cuadrada que podés escanear para conectarte.

### 3. Conectá el control del director

1. Abrí Visual Player en el otro dispositivo.
2. En **Control Remoto**, escribí el código de la Mesa (las letras se convierten automáticamente a mayúsculas) y tocá la flecha **Conectar** o presioná **Enter** en el teclado virtual.
3. También podés tocar **Escanear Código QR**. Podés activar la cámara o elegir **Subir Foto del Código QR**.
4. Si aparece **Autorización de Master Requerida** en la Mesa, compará el código de comprobación con el del control. Si coincide, tocá **Aprobar Master**.
5. Antes de continuar, comprobá que la Mesa indique **Master Conectado** y que el control indique **Mesa OK**.

**Resultado esperado:** el director tiene sus controles y la Mesa queda lista para recibir los cambios. Comprobamos la conexión por código y WebRTC entre dispositivos Android físicos (celular y tablet); el escaneo de cámara y la aprobación manual cuando se solicite conservan sus pasos respaldados.

### 4. Mostrá una escena

1. En el control, abrí **Sesión** y tocá **Vista Clásica**.
2. Elegí **PREPARACIÓN** para preparar el cambio de escena.
3. En **Cambiar Escenario**, elegí una escena de la campaña.
4. Tocá **Revisar y Publicar** y revisá los cambios, o **Publicar Todo** si querés enviar el borrador completo.
5. Mirá la Mesa para confirmar que aparece el fondo elegido.

**Ejemplo:** elegí una taberna para representar la llegada del grupo a una posada.

### 5. Agregá un personaje y música

1. En la Vista Clásica, buscá **Personajes en Escena** y tocá **Invocar NPC** o **+ Invocar de la Biblioteca**.
2. Elegí un personaje. Si seguís en Preparación, publicá el borrador cuando esté listo.
3. Volvé a **Vista Sesión** con **Volver a Vista Sesión**.
4. Si la escena tiene audio, tocá **Sonar Música**.
5. En la Mesa, tocá **Haz clic para habilitar sonido en la mesa** si aparece ese aviso.

**Resultado esperado:** el grupo ve el personaje sobre el fondo y escucha el ambiente de la escena. Comprobá ambos resultados en la Mesa; el control por sí solo no confirma que todo se vea y se oiga correctamente.

Algunas escenas preparadas ya traen personajes y audio. Revisá qué cargó la escena antes de invocar personajes o cambiar la reproducción.

<a id="taller-preparacion"></a>

## Crear y preparar escenas sin conectar una Mesa (Taller de Preparación)

Podés crear escenarios, importar fotos de tu dispositivo y armar personajes antes del día de la partida, **sin necesidad de abrir una sala ni conectar una segunda pantalla**:

1. En la pantalla inicial (Lobby), buscá la tarjeta **Preparar Escenas** (*«Crear y organizar sin conectar una Mesa»*) y tocá **Abrir Taller**.
2. Arriba tenés el selector de campaña para elegir sobre cuál estás trabajando o crear una nueva con el botón **+**.
3. Encontrarás tres pestañas principales:
     - **Escenas:** Muestra las escenas preparadas con fondo y cantidades de variantes, imágenes y personajes; el conteo de imágenes y elementos ocultos incluye la escena base y sus variantes. El total de ocultos suma cada aparición oculta que se presentará y excluye personajes en reserva. Tocá **Nueva Escena** o la miniatura de una escena para abrir el **Estudio de Escena**, donde podés preparar condiciones, variantes, imágenes, personajes, secuencia de revelado y plantillas. En cada imagen o personaje, elegí **Entrada** y **Velocidad**; esas opciones se usan al tocar **Revelar siguiente**. Los elementos de un mismo grupo aparecen juntos, aunque cada uno puede tener una animación distinta. Las escenas anteriores usan fundido rápido si no tienen una opción guardada. Cada tarjeta indica si el nombre y los fondos están listos, si hay algo para revisar o si alguna imagen de la biblioteca tiene resolución inferior a la recomendada (fondos bajo 1200 px; props, retratos y expresiones o estados visuales activos bajo 700 px); la tarjeta muestra cuáles recursos revisar con su tamaño en píxeles y la recomendación, y el aviso abre el Estudio. Si un archivo de la biblioteca todavía no tiene dimensiones registradas, el Taller las mide al revisar la escena e indica **Revisando la resolución de las imágenes de escena…** mientras termina. El filtro **Con preparación pendiente** incluye escenas sin nombre, con nombre repetido o sin fondo base, variantes sin nombre, con nombres repetidos o sin fondo y escenas con imágenes de resolución baja. Usá **Con imágenes para mejorar** para ver solo esas escenas. Cada opción del filtro muestra cuántas escenas coinciden con la búsqueda actual. En cada tarjeta, **Preparar** abre el Estudio y **Vista previa** enseña la escena guardada como la verá el grupo. Las carátulas y la vista previa también recuperan automáticamente el original de las imágenes antiguas cuando está guardado en **Mi Biblioteca**. Dentro del Estudio, la vista previa usa los cambios del borrador sin publicarlos. En **Más acciones** encontrás **Abrir lienzo**, **Guardar como plantilla**, **Duplicar**, **Llevar a sesión preparada** y **Eliminar**. Al trasladar, también se usan los originales guardados en **Mi Biblioteca** cuando la escena conserva referencias antiguas a miniaturas. El selector del traslado indica si la escena es nueva, está al día o si la copia de la preparación quedó desactualizada. Al volver a trasladarla, se actualiza esa copia; en modo **Repertorio**, el borrador actual permanece igual. Si elegís abrirla como escena en preparación, el borrador recibe la escena completa: fondo, imágenes, personajes sugeridos o colocados, clima y luz. Al terminar, **Abrir Preparación** te lleva a Control con la escena en el borrador; la Mesa de los jugadores no cambia hasta que publiques. **Abrir lienzo** conserva el compositor táctil de pantalla completa y sus borradores recuperables. Usá la búsqueda para encontrar escenas por nombre, variante, imagen o personaje, incluyendo expresiones y estados visuales activos; los demás filtros muestran escenas con variantes, imágenes, personajes o elementos ocultos. **Nombre A–Z** las ordena alfabéticamente; **Más por revisar** pone primero las escenas con más pendientes. Volvé a **Orden de campaña** para arrastrarlas y cambiar su orden manual. Si la búsqueda, el filtro o el orden están activos, tocá **Limpiar búsqueda y filtros** para volver al listado completo.
     - **Personajes:** Te permite crear fichas rápidas (**+ Nuevo Personaje**) con su nombre, rol, puntos de golpe y retrato fotográfico. Al cargar el retrato desde **Galería**, queda disponible también en **Mi Biblioteca**. **Usar y conservar original completo** está activado por defecto; desactivalo si preferís ahorrar espacio. Si la imagen se reduce, el formulario avisa qué resolución se usará. Usar el original puede ocupar más espacio. Usá la búsqueda para encontrar fichas por nombre, rol, escena o descripción; cada ficha indica en cuántas escenas se usa. Tocá ese indicador para desplegar las escenas y elegir una para abrirla directamente en el **Estudio de Escena**. Filtrá también por rol o por **En escenas / Sin escena** para revisar qué fichas ya preparaste. Al editar o borrar una ficha usada, revisá el aviso: cada escena conserva su propia composición, y borrar la ficha de campaña no quita las copias de las escenas. **Mostrar todos** limpia los filtros.
   - **Banco de Imágenes:** Muestra cuántas imágenes y videos hay guardados en el dispositivo. Tocá **Explorar biblioteca** para buscar por nombre o pack, filtrar imágenes/videos y revisar los detalles de cada recurso sin seleccionarlo. Para sumar un recurso, tocá **Importar imagen o video** y elegí **Desde Dispositivo** o **Por Enlace**; las imágenes que no se puedan guardar muestran un error y dejan abierto el formulario para volver a intentar. **Revisar almacenamiento** analiza referencias en campañas, escenas, personajes (incluidos retratos, expresiones y estados visuales), diálogos, macros, handouts, presets, sesiones, packs instalados, papelera y checkpoints. En la lista de candidatos, marcá solo los recursos que quieras quitar; **Seleccionar todos** permite marcar la lista completa. El resumen muestra cuántos marcaste y el espacio estimado. Al confirmar, Visual Player vuelve a revisar que sigan sin referencias y conserva los que ahora estén vinculados. Los candidatos pueden ser archivos de biblioteca guardados para futuras escenas. También podés instalar Packs de Recursos o abrir **Respaldos y restauración** desde esta pestaña.

### Elegir imágenes desde Fotos o Archivos del teléfono (Selector Visual)

Ya no necesitás escribir direcciones de Internet ni copiar enlaces largos. Al tocar cualquier botón para cambiar fondo o retrato:

1. Se abre el **Selector Visual de Imágenes** con tres pestañas:
   - **Desde Dispositivo (Recomendado):** Tocá la zona de carga para abrir directamente el selector de Fotos o Archivos nativo de tu teléfono Android. Podés elegir imágenes JPG, PNG, WebP o GIF.
   - **Optimización y Compresión Adaptativa:** La app reduce imágenes grandes para ahorrar espacio y agilizar la carga. En el modo normal admite hasta 2560 px en el lado mayor para fondos y recursos que importás a **Mi Biblioteca** sin asignarles todavía un uso, y 2048 px para personajes y objetos; con Ahorro de Datos, los límites bajan a 1280 y 1024 px. Archivos más pequeños que ya están dentro del límite pueden conservarse sin recomprimir.
     - La app muestra las dimensiones del archivo de origen, el resultado optimizado y el ahorro estimado. Si reduce la imagen, avisa qué resolución se usará tanto en la primera colocación como en las siguientes. Para aplicar y conservar la fuente completa, marcá **Usar y conservar original completo**; ocupa espacio adicional. Si la imagen ya cumple los límites y no se modifica, queda guardada como original sin crear una segunda copia.
     - **Deduplicación Automática:** La app compara el contenido y puede reutilizar una copia existente de la misma imagen.
     - Las miniaturas de la biblioteca sirven para navegar. Al elegir una imagen se carga el archivo guardado; si conservaste el original, se usa esa versión para volver a colocarla.
   - **Mi Biblioteca:** Muestra las fotos importadas en partidas o escenas anteriores con miniaturas y búsqueda por nombre. Usá **Mayor resolución** para encontrar primero las copias con más píxeles, **Originales primero** para priorizar fuentes conservadas o marcá **Solo con original** para ocultar las que no tienen esa fuente; **Más recientes** ordena por fecha. Cada tarjeta indica si se usará el original o la versión guardada y muestra sus dimensiones. Una etiqueta ámbar **Baja** señala las imágenes que pueden verse borrosas al ampliarlas en el uso actual. Al seleccionar imágenes antiguas sin dimensiones registradas, la biblioteca muestra **Midiendo resolución del archivo completo…**, lee sus dimensiones y actualiza la tarjeta; el botón para colocar la imagen espera a que termine esa medición para que puedas revisar el resultado. Tocá una tarjeta para seleccionarla; después podés abrir **Vista previa grande** para revisar el archivo completo. Si se conservaron ambas copias, alterná **Original** y **Optimizada** para compararlas. En la vista previa, **Ajustar** muestra la imagen completa en pantalla y **100 %** permite inspeccionarla al tamaño real de sus píxeles; también se muestra el tamaño del archivo. El botón de confirmación indica qué versión se colocará y agrega **baja resolución** a su texto cuando esa copia puede verse borrosa al ampliarla. Al cargar una imagen desde el dispositivo, **Usar y conservar original completo** aparece activado por defecto para que los usos siguientes mantengan la calidad de origen; desactivalo si preferís ahorrar espacio. En el selector normal, las copias de baja resolución ofrecen **Importar mejor versión** para volver al dispositivo y cargar un archivo de mayor resolución; esa acción conserva el original completo. Si elegís el mismo archivo, la biblioteca intenta mejorar la copia existente. La vista de solo lectura muestra el aviso, pero no permite importar. La ayuda al enfocar la tarjeta detalla además las dimensiones del archivo de origen, cuando se conocen. La miniatura solo sirve para explorar la biblioteca.
   - **Por Enlace:** Para cuando quieras pegar una dirección web tradicional si así lo preferís.
2. Al elegir una imagen, la app te muestra su previsualización en el encuadre 16:9 (para fondos) o en círculo/cuadrado (para retratos). Podés darle un nombre personalizado antes de confirmar.

### Creador de Tokens Integrado (Token Creator)

Al crear o editar cualquier personaje (tanto en el **Taller de Preparación** como en el **Control Modular** mediante el botón **Editar Ficha**), el director dispone del botón **Crear Token** junto al avatar del personaje:

1. **Lienzo circular interactivo:** Podés cargar cualquier foto o ilustración desde tu teléfono o computadora. La imagen se proyecta dentro de una máscara circular transparente de alta precisión.
2. **Ajuste de encuadre y zoom:** Con el deslizador de aumento (`-` / `+` de 0.5x a 3.0x) y arrastrando directamente sobre el círculo, podés centrar la cara o el detalle de la criatura fácilmente con el dedo o el mouse.
3. **Colores de bando y auras:** Elegí el color del borde perimetral entre 6 tonos para rol:
   - **Oro:** Tradicional / PJs protagonistas.
   - **Plata:** Neutral / PNJs importantes.
   - **Aliado (Verde esmeralda):** Compañeros o invocaciones aliadas.
   - **Enemigo (Rojo carmesí):** Rivales o monstruos hostiles.
   - **Arcano (Cian etéreo):** Magos, espíritus o elementos místicos.
   - **Sombra (Púrpura abisal):** Demonios, nigromantes o criaturas corruptas.
4. **Estilos de marco RPG:**
   - **Clásico:** Borde limpio y elegante con doble línea refinada.
   - **Rúnico:** Borde con marcas arcanas y glifos antiguos en relieve.
   - **Heavy Metal:** Borde grueso reforzado con remaches y acabado de hierro forjado.
   - **Neón:** Anillo resplandeciente con destello de energía y luz difusa.
5. **Exportación transparente inmediata:** Al tocar **Usar este Token**, la app genera un PNG circular limpio con canal alfa (fondo transparente) y lo asigna automáticamente al personaje, reflejándose al instante en la mesa.

### Componer cómodamente con el dedo (Compositor Táctil de Pantalla Completa)

Al crear o editar una escena desde el taller, se abre el **Compositor de Escenas a Pantalla Completa**:

1. **Lienzo Protagonista 16:9 Limpio:** La escena ocupa el centro de la pantalla con la proporción exacta que verá el grupo. Cada figura aparece en el mismo lugar en que la verá la Mesa. Si la escena todavía no tiene posiciones propias, el lienzo muestra sus **personajes sugeridos**; guardar sin moverlos los deja como sugeridos. Se eliminó cualquier barra flotante invasiva sobre el lienzo para que nada tape las figuras ni el encuadre. Si dos figuras están muy juntas, el nombre de una pasa al lugar libre más cercano (arriba, abajo o al costado) para que se lean los dos; la figura no cambia de lugar.
2. **Cabecera Despejada, Guardado Continuo y Menú (`⋮`):**
   - La barra superior conserva la flecha de regreso, el nombre de la escena, el botón compacto **💾 Guardar** y la píldora verde de confirmación: **✓ Borrador guardado**.
   - **Recuperación Resiliente tras Cierres Inesperados:** La app guarda de forma instantánea y síncrona cada movimiento, figura agregada o cambio de escala. Si el sistema operativo Android cierra la app repentinamente por falta de memoria o la batería se agota mientras editás, al volver a abrir la escena en el Taller aparecerá la ventana **Borrador Recuperado**:
     - Te indicará la hora exacta del borrador y la cantidad de figuras detectadas.
     - Podés tocar **Continuar con el borrador (Recomendado)** para retomar la escena exactamente donde la dejaste, o **Volver a la versión guardada** si preferís descartar las modificaciones no consolidadas.
   - Las acciones secundarias como **Añadir a preparación** y **Cambiar fondo** se agrupan en el menú de tres puntos (`⋮`), evitando que los controles compitan por el ancho en teléfonos estrechos.
3. **Tres Modos Táctiles Inequívocos:** En la franja superior podés alternar el comportamiento del contacto con la pantalla:
   - **Figuras:** Modo predeterminado para tocar, seleccionar y mover personajes. Cuenta con un **umbral táctil de tolerancia** (10 píxeles): tocar una figura para seleccionarla o un pequeño temblor del dedo no la desplaza involuntariamente ni ensucia el borrador. El arrastre solo comienza al superar ese umbral, manteniendo exactamente el punto relativo donde apoyaste el dedo.
   - **Desplazar Vista:** Te permite mover el área de trabajo (*pan*) y hacer zoom privado sin alterar la mesa de los jugadores.
   - **Ajustar Fondo:** Arrastrá sobre el lienzo para correr el fondo hasta un 25 % hacia cada lado. La imagen se agranda lo justo para no dejar bordes vacíos. El ajuste se guarda con la escena y la Mesa lo muestra igual. **Restablecer fondo** lo quita; cambiar la imagen de fondo también.
4. **Panel Contextual Inferior Unificado (Altura Fija de 185 px):**
   - Para evitar que la pantalla salte o se deforme al seleccionar un elemento, tanto la bandeja de pestañas general como los ajustes de la figura seleccionada comparten exactamente la misma altura fija (185 píxeles).
   - Al tocar una figura, la bandeja se transforma automáticamente en su panel de ajuste con:
     - **Cabecera de Figura:** Retrato y nombre de la figura, botón **Espejo** (reflejo horizontal), **Capas** (adelante/atrás), **Retirar** (papelera) y el botón **✕ Volver a herramientas** para deseleccionar y regresar a las pestañas normales.
     - **Controles de Tamaño:** Botones `-` y `+` con porcentaje visible para agrandar o achicar el personaje.
     - **Cruceta D-Pad con pasos de píxeles reales:** En lugar de porcentajes genéricos, incluye un selector de pasos calibrado al lienzo de 1920×1080: **Fino (1px)** para alineación milimétrica, **Normal (5px)** para movimiento estándar y **Amplio (20px)** para desplazamientos rápidos. Comparte los mismos límites que el arrastre, permitiendo acercar personajes a los bordes de la pantalla.
5. **Crear Personajes sin salir de la Composición:**
   - En la pestaña inferior **Personajes**, el botón destacado **+ Nuevo** abre una ventana modal donde ingresás nombre y foto. Al confirmar, el personaje se guarda en la campaña y se coloca de inmediato en el escenario en una posición visible.
6. **Añadir a Preparación (Traslado seguro a una partida):**
   - Desde el menú `⋮` del Compositor podés enviar la escena a cualquier preparación activa o crear una nueva sesión en el momento, sin publicar nada automáticamente a la Mesa.
7. Tocá la flecha **Atrás** para volver al taller en cualquier momento.

**Si una escena se guardó con el lienzo antes de esta corrección:**

- Las figuras que quedaron amontonadas abajo a la izquierda en la Mesa se acomodan solas al abrir la escena. No tenés que hacer nada.
- Si la escena perdió sus personajes sugeridos, abrí **Preparar**, entrá en la pestaña de personajes, tocá **Usar sugeridos** y guardá. La app no lo hace sola porque no puede distinguirla de una **Escena vacía** hecha a propósito.
- Los ajustes de fondo que no se habían guardado hay que volver a hacerlos.

---

<a id="publicar"></a>

## En Vivo, Preparación y Publicar

| Control | Qué significa para vos |
| --- | --- |
| **EN VIVO** | Los cambios de escena que hacés en este modo se envían a la Mesa. |
| **PREPARACIÓN** | Preparás un borrador del estado de la escena antes de enviarlo. También aparece como «Staging». |
| **Revisar y Publicar** | Revisás las diferencias y elegís qué cambios enviar. El diálogo permite **Publicar Seleccionados**. |
| **Publicar Todo** / **Llevar a Mesa** | Enviás el borrador completo. El nombre depende de la vista. |
| **Descartar borrador** | Abandonás los cambios pendientes y volvés al estado en vivo. |
| **Publicar Directo** | Envía la escena directamente. Usalo cuando ya estés listo para mostrarla. |

**Guardar** conserva contenido para usarlo después. **Publicar** cambia lo que recibe la Mesa. Guardar una campaña, una conversación o una composición no significa que ya esté en pantalla.

### Previsualización y los tres indicadores de la Mesa

La barra superior del director incluye una previsualización que reproduce exactamente lo que ve el grupo:

- **Escenario 16:9 con bandas neutras:** La escena se calcula en una proporción estándar (16:9) y se adapta a la forma física de la pantalla del grupo (sea televisor 16:9, tablet 16:10 o celular) rellenando los bordes sobrantes con bandas negras neutras, sin recortar ni deformar las figuras. Si el dispositivo está en vertical, la previsualización sugiere girarlo para mejorar la visibilidad.
- **Pestaña «En Pantalla»:** Muestra la última composición que la Mesa física confirmó haber recibido.
- **Pestaña «Borrador»:** Muestra lo que estás preparando antes de enviarlo.
- **Botón «Vista prevista»:** Si la Mesa acaba de conectarse y todavía no envió su primera confirmación, te permite revisar qué imagen local espera proyectar.

Debajo de la previsualización verás **tres indicadores independientes**:

1. **Estado:** Informa si la orden fue recibida (`Rev. X`), si está en tránsito (`Enviando`) o si falló (`Error`).
2. **Imágenes:** Indica si los retratos y fondos ya cargaron en la pantalla (`Img listas`) o si están descargándose (`Cargando X pend.`). Si proyectás una imagen que la Mesa todavía no tiene lista, aparecerá una advertencia: *«Imagen pendiente de descarga en la Mesa»*.
3. **Audio:** Informa si el sonido está habilitado (`Audio OK`) o si requiere atención (`Tocar Mesa`). Muchos navegadores bloquean la música hasta que alguien toca físicamente la pantalla del dispositivo de los jugadores.

Preparación se aplica al borrador de la escena. Las herramientas con acciones explícitas como **Ejecutar en Vivo**, **Proyectar a la Mesa**, **Rayo** o los efectos de sonido pueden actuar sobre la Mesa directamente. Para ensayar sonidos o conversaciones, usá su opción específica de ensayo privado. La cobertura de Preparación en las herramientas avanzadas sigue pendiente de prueba completa.

Si la app pregunta si querés reemplazar un borrador, tené en cuenta que el nuevo reemplaza los cambios que estabas preparando. Elegí **Cancelar** si necesitás revisarlos primero.

<a id="catalogo"></a>

## Catálogo de funciones

Esta lista reúne los controles encontrados en la versión local revisada. Comprobamos visualmente las vistas Sesión y Vista Clásica, y completamos el recorrido básico de conexión y publicación de una escena. Las herramientas restantes necesitan pruebas específicas; su presencia en esta lista no equivale a una prueba completa aprobada.

| Quiero… | Dónde buscar | Para qué sirve |
| --- | --- | --- |
| Conectar la Mesa y el control | Inicio: Pantalla de Escena / Control Remoto | Conectar por código o QR. |
| Mostrar la Mesa a pantalla completa | Mesa: Pantalla Completa | Aprovechar el espacio de la pantalla. |
| Organizar aventuras | Campañas / título de campaña | Crear, cambiar, duplicar o eliminar campañas. |
| Crear fondos y lugares | Campañas → Nuevo Escenario | Guardar fondo, cartel, clima, iluminación, música y notas. |
| Crear personajes | Campañas → Nuevo NPC | Guardar nombre, retrato, descripción y puntos de golpe. |
| Cambiar de escenario | Sesión → Vista Clásica → Cambiar Escenario | Elegir qué lugar mostrar o preparar. |
| Mostrar u ocultar el nombre del lugar | Sesión → Mostrar Cartel / Ocultar Cartel | Controlar el título que ve el grupo. |
| Mostrar personajes y expresiones | Modo Dirección o Vista Clásica → Personajes en Escena | Añadir, hacer entrar, retirar a reserva, mover y destacar al que habla; usar expresiones si están disponibles. |
| Colocar personajes y objetos | Sesión → Compositor | Mover, cambiar tamaño y ordenar elementos; guardar composiciones. |
| Cambiar el encuadre | Sesión → Cámara | Mostrar un plano general, enfocar al hablante o al grupo y restablecer la cámara. |
| Ambientar el lugar | Vista Clásica: clima e iluminación | Cambiar el ambiente visual de la escena. |
| Usar conjuntos de luces | Sesión → Presets Luz | Combinar luces con las actuales o reemplazarlas; guardar conjuntos propios. |
| Activar ambientes localizados | Sesión → Luces / Ambiente | Encender o apagar luces y efectos que la escena ya tenga configurados. |
| Cambiar una escena preparada | Sesión: variantes e interacciones | Aplicar variantes o acciones disponibles en esa escena. Solo aparecen cuando existen. |
| Disparar un efecto dramático | Sesión → Rayo / Temblor | Lanzar un efecto puntual. |
| Controlar relámpagos | Sesión → Auto-Tormenta / Con Destellos | Activar la tormenta automática o cambiar a **Sin Destellos**. |
| Reproducir música | Sesión → Sonar Música / Pausar Música | Controlar la música ambiental de la escena. |
| Elegir música por ambiente | Sesión → Banda Sonora | Configurar pistas según el tipo de lugar y la situación. |
| Bajar la música mientras narro | Sesión → Hablar | Atenuar el fondo mientras hablás; elegir cuánto baja. |
| Reproducir sonidos cortos | Sesión → SFX Pad | Elegir efectos y probarlos en modo privado o enviarlos a la Mesa. |
| Mostrar conversaciones | Sesión → Diálogos & Narración | Mostrar frases, narrar y avanzar por un guion. |
| Preparar un guion | Diálogos & Narración → Nuevo | Crear intervenciones, notas privadas, acciones y ensayar. |
| Revelar una identidad gradualmente | Sesión → Revelaciones | Mostrar rostro o nombre cuando el personaje lo permita. |
| Mostrar mapas o pistas | Sesión → Documentos / Handout en Mesa | Proyectar páginas con imágenes y revelar partes gradualmente. |
| Gestionar una batalla | Combate | Combatientes, iniciativas, turnos, puntos de golpe y condiciones. |
| Reutilizar encuentros | Combate → Encuentros Guardados | Recuperar encuentros preparados y gestionar refuerzos. |
| Controlar el tiempo por turno | Combate: reloj | Iniciar, pausar, reiniciar, añadir tiempo y elegir si se muestra. |
| Encadenar efectos | Momentos | Preparar y ejecutar una secuencia de acciones. |
| Tener acciones a mano | Sesión: favoritos | Guardar accesos a escenas, momentos y sonidos. |
| Consultar notas y tirar dados | Notas DM (Notas en la barra móvil) | Escribir notas de escena y tirar d4, d6, d8, d10, d12, d20 o d100. |
| Registrar lo descubierto | Sesión → Diario | Consultar revelaciones, estado del mundo y pendientes. |
| Preparar la próxima partida | Sesión → Preparar Sesión | Revisar continuidad y cargar una preparación en borrador. |
| Mostrar «Anteriormente…» | Sesión → Crónica | Crear y proyectar un resumen con diapositivas. |
| Llevarme un resumen escrito | Sesión → Exportar Crónica | Revisar el texto, copiarlo, descargarlo o imprimirlo. |
| Corregir o recuperar un estado | Barra superior: Deshacer, Rehacer, Historial y Checkpoints | Revisar acciones y recuperar estados anteriores. |
| Ocultar la pantalla o detener una secuencia | Barra de emergencia | Blackout, Parar Momento y controles de audio. |
| Guardar una copia de campaña | Campañas → Exportar / Importar | Descargar o recuperar un archivo de campaña. |

<a id="campanas"></a>

### Preparar escenas desde el celular

En una pantalla chica, el Taller se acomoda para usarlo con el pulgar:

- **Lista de escenas:** cada escena ocupa una fila, con su miniatura, **Preparar**, vista previa (ojo) y más acciones (**⋯**). **Nueva Escena** queda siempre abajo a la derecha. Los datos en cero no se muestran, ni tampoco el aviso de que el nombre y los fondos están listos: si ves un aviso, hay algo para revisar. **⋯** abre las acciones de esa escena en un panel abajo; tocá afuera para cerrarlo.
- **Vista previa:** con el celular en horizontal, los textos y botones quedan a la izquierda y la escena a la derecha.
- **Estudio de Escena:** ocupa toda la pantalla y el botón de guardar queda siempre abajo, sin recorrer el formulario. **Guardar como plantilla** está justo antes, al final de cada sección.
- **Lienzo táctil:** **Ocultar panel** pliega las herramientas para tener más lugar al acercar o desplazar la vista. **Mostrar panel** las devuelve. Los botones de acercar y alejar están debajo de la escena, sin tapar figuras ni nombres. La tilde verde junto al nombre indica que el borrador está guardado en este dispositivo; para guardar la escena tocá **Guardar**.

En una computadora, el botón de guardar del Estudio y **Ocultar panel** funcionan igual.

### Duplicar una escena y trabajar con campañas grandes

- **Duplicar escena:** tocá **⋯** (*Más acciones*) y **Duplicar escena**. La copia aparece al lado de la original, con *(Copia)* en el nombre, y un aviso con **Deshacer** la quita. La copia conserva el cartel de lugar: si no cambiás el **Banner Principal**, en la Mesa se lee el nombre de la original.
- **Miniaturas:** las listas usan versiones livianas de tus fondos. La primera vez que ves una escena, su miniatura puede tardar un momento en aparecer; después queda guardada en el dispositivo. En la Mesa siempre se usa la imagen completa.

*Ejemplo:* para la versión nocturna de un puerto, duplicá *Puerto*, tocá **Preparar** en la copia, cambiá el nombre, el banner y la iluminación, y guardá.

## Crear una campaña, escenas y personajes

### Crear o cambiar de campaña

Tocá el título de la campaña en la parte superior, o **Campañas → Cambiar Campaña**. En **Tus Campañas & Aventuras**, elegí una existente o **Nueva Campaña**. Completá el título y la descripción y usá el botón de creación del formulario.

La misma ventana ofrece duplicar y eliminar campañas. Duplicar puede servirte para preparar una variante de la aventura. Antes de eliminar contenido propio, guardá una copia con **Exportar**.

### Crear y preparar una escena (Estudio de Escena)

1. Entrá en **Campañas → Nuevo Escenario** (o tocá **Nuevo** en el carrusel de mapas, o **Editar** en **Mapa y escena** para modificar el escenario activo). En **Crear desde plantilla**, tocá **Vista previa** para inspeccionar una composición sin reemplazar el formulario; elegí **Usar esta plantilla** cuando quieras cargarla. Esperá a que termine **Preparando la plantilla e imágenes…** antes de seguir; mientras tanto, el editor bloquea cambios para evitar que se mezclen con la carga.
2. Si ya armaste el mapa, los personajes, las imágenes o el clima en la mesa, tocá **Capturar mesa actual** arriba del formulario para rellenar todo en 1 toque. Reemplaza lo que había en el formulario; el aviso que aparece incluye **Deshacer** por si tocaste por error.
3. En **Condiciones**, completá **Nombre de la Escena** y elegí el fondo con **Galería** o **Biblioteca / URL**. Elegí **Transición al entrar**: **Suave**, **Corte** o **Negro**; se aplica al entrar a la escena, incluso si elegís una variante. También podés tocar **Ajustar encuadre de entrada**: arrastrá la vista 16:9 para encuadrar y usá **Zoom inicial**. Tocá **Guardar encuadre**; **Centrar y restablecer** vuelve al centro en zoom 1×. Configurá además **Banner Principal**, subtítulo, si querés mostrar el cartel al entrar, **Clima Inicial**, **Iluminación**, **Audio Ambiental** y tus **Notas Secretas del DM**.
4. En **Imágenes**, agregá objetos o cartas desde **Galería** o **Biblioteca**, elegí cuáles empiezan ocultas y prepará **Grupo** y **Orden**. En cada imagen y personaje, configurá **Entrada** y **Velocidad** para cuando uses **Revelar siguiente**; el ajuste **Reducir movimiento** del dispositivo evita esos efectos animados. Al escribir un grupo, podés elegir uno ya usado en la escena o sus variantes; las imágenes y personajes con el mismo grupo se revelan juntos. Usá **Mostrar** y **Buscar imagen** para filtrar la lista; **Mostrar filtradas** y **Ocultar filtradas** cambian solo las imágenes que coinciden con ambos filtros. Los botones de ojo muestran u ocultan todas las imágenes de una vez; **Deshacer** recupera su visibilidad anterior. Esta acción conserva grupo, orden y animación. La lista sigue el orden de revelado; usá las flechas para mover una imagen antes o después y actualizar la secuencia. Tocá el botón de copia para duplicar una imagen con su posición, tamaño, visibilidad, grupo y animación; la copia se desplaza un poco para que puedas distinguirla. Tocá la papelera para quitar una imagen; el aviso ofrece **Deshacer** para recuperarla en el mismo lugar. Tocá **Editar en lienzo** para arrastrar imágenes y personajes, ajustar su tamaño y guardar su posición. Los elementos ocultos quedan atenuados para que puedas ubicarlos sin mostrarlos al grupo. En **Variantes**, podés mostrar u ocultar todas sus imágenes propias, y la misma acción duplica una imagen dentro de esa variante.
5. En **Variantes**, agregá fondos y condiciones alternativas dentro del mismo escenario (por ejemplo *Día*, *Noche* o *Incendio*) y elegí si alguna debe abrirse como **Inicial**. Usá las flechas de cada variante para ordenar cómo aparecen en el control de la partida. **Duplicar** copia el fondo, las condiciones, el encuadre, las imágenes y los personajes de una variante para que cambies solo lo necesario; la copia queda con el nombre «(copia)». **Editar en lienzo** permite preparar el fondo, las imágenes y los personajes de esa variante. También podés agregar imágenes directamente con **Imagen Galería** o **Imagen Biblioteca**; al hacerlo, la variante guarda una lista propia que podés ajustar y desde la que podés quitar imágenes con el botón de papelera. En las listas largas, buscá por nombre y filtrá por **Visibilidad al entrar** para ver solo las imágenes o personajes ocultos o visibles. **Mostrar filtradas** y **Ocultar filtradas** actúan sobre las imágenes o personajes que coinciden con ambos filtros; el aviso ofrece **Deshacer**. Para personajes, estos botones se desactivan si no hay coincidencias que necesiten el cambio. Los controles **Mostrar todos** y **Ocultar todos** siguen ajustando la lista completa de imágenes o personajes al entrar, y también permiten **Deshacer**. En personajes, las apariciones en reserva quedan fuera de estas acciones. El aviso también permite recuperar una imagen quitada o una variante eliminada con sus ajustes. Tocá **Encuadre** para darle un encuadre de entrada propio; si no, usa el de la escena. **Usar encuadre base** quita el ajuste propio. Si no personalizás sus imágenes o personajes, la variante conserva la preparación base. En las listas de apariciones de una variante, el botón de copia agrega otra instancia independiente del personaje.
6. En **Personajes**, buscá por nombre si la campaña tiene muchos NPCs y seleccioná los sugeridos para la escena. La búsqueda también filtra las posiciones guardadas y los ajustes de revelado, sin borrar lo que ya seleccionaste. Si guardaste posiciones exactas o elegiste NPCs sugeridos, usá **Visibilidad al entrar** para filtrar todos, ocultos o visibles. **Mostrar filtrados** y **Ocultar filtrados** cambian solo los personajes que coinciden con la búsqueda y el filtro; **Deshacer** restaura los estados anteriores. Los botones se desactivan si no hay coincidencias que necesiten el cambio. Elegí **Usar sugeridos**, **Escena vacía** o conservá las posiciones exactas guardadas. **Mostrar todos** y **Ocultar todos** cambian la visibilidad inicial de toda la lista en un paso; excluyen personajes en reserva y **Deshacer** restaura los estados anteriores. Tocá **Editar en lienzo** para colocarlos. En las listas de apariciones, el botón de copia crea otra instancia del personaje con una posición independiente y conserva sus ajustes de grupo, orden y animación. Si duplicás desde NPCs sugeridos, la escena pasa a guardar posiciones exactas para poder distinguir ambas instancias. El orden de aparición no cambia las capas visuales.
7. En **Momentos**, elegí la escena base o una variante. En **Crear un momento eligiendo qué aparece**, buscá por nombre si la lista es larga y marcá una o varias imágenes y personajes visibles; cambiar el filtro no quita las selecciones. Escribí un nombre y tocá **Crear momento con… elementos**. Los elementos seleccionados quedan ocultos al entrar y aparecen juntos. Repetí el paso para preparar otros momentos; su orden queda al final de la secuencia. Si ya hay momentos y agregaste más elementos visibles, tocá **Ocultar los… elementos restantes y crear un momento por elemento** para sumarlos al final sin reemplazar los momentos existentes. En cada tarjeta se ve qué elementos contiene: usá las flechas para adelantar o atrasar el momento, o el botón del ojo para que sus elementos queden visibles al entrar. Esto los saca de la secuencia, pero no los elimina de la escena. Si preferís preparar todo de una vez, **Ocultar todo y crear un momento por elemento** oculta cada elemento y crea una aparición individual. Los personajes retirados a la reserva no se modifican. Para agrupar elementos después, usá las pestañas **Imágenes** y **Personajes**. Para cada momento también podés cambiar el nombre, elegir una **Iluminación**, un **Efecto de sonido** y un encuadre con centro y zoom. Si no elegís un efecto, conserva el que ya está activo.
8. Tocá **Vista previa** para ver **Vista de entrada** tal como la recibirá el grupo, o elegí **Simular presentación** y avanzá con **Siguiente momento**. Antes de cada paso, la ventana indica el nombre del momento y qué imágenes o personajes aparecerán. Usá **Anterior** para ocultar el último momento y volver al paso previo, o **Reiniciar** para volver al comienzo. También podés navegar con las flechas izquierda/derecha; la barra espaciadora avanza. Al terminar, confirma que la secuencia está completa. La simulación no publica cambios ni reproduce sonidos.
9. Tocá **Crear Escena** (o **Guardar Cambios**). Al pasar de una escena a otra durante la partida, Visual Player guarda tus cambios de la escena que dejás y restaura automáticamente todas las condiciones, imágenes y personajes preparados del destino.

Las imágenes que cargás desde **Galería** dentro del Estudio también se guardan en **Mi Biblioteca** como versión optimizada para reutilizarlas. En la pestaña de condiciones, **Conservar también el original al cargar desde Galería** está activado por defecto; desactivalo si preferís ahorrar espacio. La opción se aplica a fondos, variantes y props de esa edición. Después de cargar, el resumen bajo las pestañas del Estudio muestra las dimensiones y el tamaño del original y de la versión optimizada, e indica cuál se aplicó. También avisa si la fuente tiene pocos píxeles para ampliarla en la Mesa. Queda visible aunque cambies de pestaña. Al elegir desde **Mi Biblioteca**, el Estudio también mide la versión aplicada y mantiene visibles las dimensiones de la versión aplicada, si se usó el original guardado o la copia, el tamaño en bytes y las dimensiones del origen cuando difieren; si puede verse borrosa, indica que podés importar una mejor antes de volver a elegirla. En el Selector de Imágenes también está disponible **Usar y conservar original completo**, activado por defecto al cargar desde el dispositivo. Si una escena antigua quedó guardada con la miniatura o la versión optimizada de una imagen de **Mi Biblioteca**, al abrirla el Estudio o insertarla como plantilla intenta recuperar el original o la versión completa guardada. La recuperación aparece como **Hay cambios sin guardar** y queda protegida por el borrador local; guardá la escena para conservarla.

Arriba del formulario, **Progreso de preparación** confirma si el nombre y el fondo están listos y señala variantes que usan el fondo base. Al abrir una escena, muestra **Cargando escena y revisando imágenes…**; el progreso también señala el nombre de escena repetido y las variantes sin nombre o con nombres repetidos, además de las que usan el fondo base, y te lleva a **Condiciones** o **Variantes** para corregirlas; mientras tanto, los controles de edición y las acciones que cambian el formulario, como **Crear desde plantilla** o **Capturar mesa actual**, quedan desactivados. Si recupera una versión de mayor calidad desde **Mi Biblioteca**, lo indica y recomienda guardar para actualizar la escena. También muestra **Hay cambios sin guardar** mientras editás y **Guardando cambios…** al confirmar; durante ese guardado, los controles quedan temporalmente desactivados. El Estudio guarda los cambios como borrador local en este dispositivo. Mientras muestra **Protegiendo cambios…**, esperá antes de guardar o cerrar. Cuando lo logra, muestra **Cambios protegidos en este dispositivo**; si falla, avisa **Borrador sin proteger** y ofrece **Reintentar**. Si vuelve a fallar, guardá la escena antes de cerrar. Si cerrás la app o se interrumpe antes de guardar la escena, al volver a abrir el Estudio podés elegir **Recuperar cambios** o **Descartar borrador**. Este borrador no se publica en la Mesa ni reemplaza la escena guardada hasta que tocás **Crear Escena** o **Guardar Cambios**. Si intentás cerrar con cambios pendientes, la app pide confirmación; si falla el guardado de la escena, el Estudio permanece abierto para volver a intentarlo. Tocá un aviso para ir a la pestaña correspondiente. El resumen superior separa los elementos ocultos de la escena base de las apariciones ocultas en variantes, distingue imágenes y personajes y ofrece «Revisar base» y «Revisar variantes» para ir a sus controles. La cantidad de imágenes, personajes, variantes y elementos ocultos es informativa: no hace falta agregar contenido opcional para guardar una escena. Tocá **Vista previa** para revisar el borrador en una ventana grande y alternar entre la escena base y sus variantes; las que no tienen nombre muestran un nombre de respaldo, las que repiten nombre se distinguen por opción y las que usan el fondo base quedan indicadas en el selector. **Vista de entrada** muestra lo que verá el grupo; **Simular presentación** permite probar la secuencia con **Siguiente momento**, volver con **Anterior** o empezar de nuevo con **Reiniciar**. Los personajes ocultos o en reserva y las imágenes ocultas no aparecen en la vista activa; al volver con **Anterior**, los elementos que salen se muestran durante su transición. También podés avanzar con la flecha derecha o la barra espaciadora y volver con la flecha izquierda. La simulación es local: no publica cambios en la Mesa ni reproduce sonidos.

**Ejemplo:** «Posada del Dragón», una imagen de la taberna de día como base, un candelabro y una carta preparada en **Imágenes**, y una variante llamada «Noche Lluviosa» con iluminación *Antorchas* y clima *Lluvia* lista para cambiar en 1 toque.

Al terminar de editar, tocá **Aplicar a escena** para volver al formulario y luego **Crear Escena** o **Guardar Cambios** para guardar. En Control, **Siguiente momento** revela el grupo siguiente en el orden preparado y aplica su iluminación, encuadre y sonido si corresponde; antes de tocarlo, el panel muestra qué imágenes y personajes aparecerán. En computadora, también podés usar `Alt+R` para revelar el siguiente y `Alt+Mayús+R` para ocultar el anterior; los atajos no se activan mientras escribís en un campo. El sonido se reproduce al revelar en vivo; en borrador no suena. **Ocultar anterior** vuelve a ocultar el último grupo y restaura la iluminación y cámara anteriores; el sonido ya reproducido no se puede deshacer. **Restablecer** (pide un segundo toque en **¿Confirmar?**) vuelve a la visibilidad inicial y recupera la iluminación y el encuadre previos a la secuencia. Al salir y volver a la escena, se conserva el progreso hasta que lo restablezcas.

### Guardar y reutilizar plantillas de escena

1. En el **Estudio de Escena**, armá o editá la escena y tocá **Guardar como plantilla**. Elegí un nombre y, si querés, agregá una descripción.
2. Para reutilizarla, entrá en **Campañas → Nuevo Escenario → Crear desde plantilla**. La plantilla abre una copia editable; cambiá el nombre o los recursos que necesites y tocá **Crear Escena** para sumarla a la campaña.
3. La copia incluye el fondo, las imágenes, las variantes y las condiciones preparadas. Las notas secretas no se copian. Los personajes de la campaña destino se vinculan por nombre cuando hay una coincidencia; los demás conservan su retrato y posición en esa escena.

Las plantillas están disponibles desde las campañas de esta instalación y se incluyen en **Exportar / Importar**. No se sincronizan automáticamente con otros dispositivos.

La app exige que quede al menos un escenario en la campaña. Las opciones de clima e iluminación del Estudio de Escena coinciden con las de la barra de Ambiente.

### Elegir imágenes y fondos de video (Selector Visual)

El **Selector Visual** permite elegir y subir tanto imágenes estáticas (`PNG`, `JPG`, `WebP`) como **fondos de video animados** (`MP4`, `WebM`):

1. **Formatos recomendados:**
   - **Videos en bucle (Loop):** ideales para cascadas, fuego crepitante, lluvia en una taberna o cielos nubosos en movimiento. Se recomiendan clips breves de entre **5 y 30 segundos** en formato MP4 (H.264) o WebM.
   - **Proporción y resolución:** preferentemente 16:9 (por ejemplo 1920×1080 o 1280×720). El escenario adapta el video automáticamente con bandas neutras sin recortar ni deformar la imagen.
2. **Generación automática de póster (Sin pantallas negras):**
   - Al cargar un video, la app extrae de inmediato una captura del primer fotograma (*póster*).
   - Este póster se proyecta al instante en la Mesa física mientras el video se descarga o transfiere por la red. Los jugadores **nunca verán una pantalla negra o vacía**.
3. **Pestañas de la Biblioteca:**
   - Podés filtrar rápidamente entre **Todos**, **Fotos** o **Videos** para localizar tus recursos sin confusiones.
   - Las tarjetas de video muestran una etiqueta con su duración exacta y una vista previa interactiva.
4. **Funcionamiento sin conexión:**
   - Tanto los videos como sus pósteres se almacenan en la memoria local del navegador/app (IndexedDB). No requieren conexión a internet una vez transferidos o empaquetados en la campaña.
5. **Comportamiento en mesa:**
   - Los videos de fondo se reproducen en bucle continuo y sin sonido por defecto (el audio de la escena se gestiona de forma independiente con la Banda Sonora y el SFX Pad).
   - Al activar el modo **Blackout (Emergencia)**, la reproducción del video se pausa inmediatamente junto con el resto de los elementos visuales.

### Crear y mostrar un personaje

1. Entrá en **Campañas → Nuevo NPC** (o en **Taller de Preparación → Personajes → Nuevo Personaje**).
2. Completá el nombre, rol o título, puntos de golpe y las notas que necesites.
3. En **Retrato**, tocá **Elegir Retrato (Fotos / Biblioteca)**:
   - Se abrirá directamente en la pestaña **Mi Biblioteca**, preseleccionando las colecciones de personajes y avatares disponibles en tus packs instalados.
   - Podés buscar por nombre o etiqueta desde el campo **Buscar activos...** o filtrar por colección con el desplegable.
   - La biblioteca carga miniaturas ligeras para navegar fluidamente entre cientos de retratos sin sobrecargar la memoria ni ralentizar el dispositivo móvil.
   - Si preferís usar una foto propia o de la web, podés alternar a la pestaña **Subir Archivo / Cámara** o **URL Externa**.
   - Al tocar el retrato deseado, queda seleccionado al instante.
4. Guardá el personaje con el botón del formulario (**Crear Personaje**).
5. En **Vista Clásica → Personajes en Escena** (o desde la sección **Añadir NPC** en el editor de escena), elegilo para sumarlo al escenario.
6. Ajustá su posición o destacalo como hablante. Para sacarlo de la escena, usá **Quitar de Pantalla**.

Quitar un personaje de pantalla conserva su ficha en la campaña. Eliminarlo desde la biblioteca de personajes es una acción permanente diferente.

<a id="ambientar"></a>

## Ambientar y organizar la escena

### Fondo, clima, cartel y música

En **Vista Clásica** encontrás los controles para cambiar el escenario, editar el cartel, ajustar el clima y la iluminación, y controlar el audio ambiental. Para el primer ensayo, hacé un cambio por vez y comprobá el resultado en la Mesa.

Desde **Sesión** tenés accesos a **Mostrar Cartel**, **Rayo**, **Temblor** y la reproducción de música. **Sin Destellos** está destinado a suprimir el destello de los relámpagos manteniendo el trueno; queda pendiente comprobar su comportamiento en los dispositivos de la partida.

### Música por lugar y sonidos

En **Banda Sonora**, elegí el tipo de lugar y la situación; agregá la **Pista Musical** y, si querés, una **Capa Ambiental Continua**. Usá **Probar en Auriculares** para ensayar en el dispositivo del director, **Guardar en Campaña** para conservar la configuración y **Proyectar Tono a la Mesa** para aplicarla.

En **SFX Pad**, seleccioná un banco y un efecto. Revisá si está en **Ensayo Activo (Local)** o **Modo Mesa (Público)** antes de tocarlo. **Detener SFX** permite detener los efectos. Si ensayás cerca de los jugadores, conectá auriculares al dispositivo del director para que no escuchen su altavoz.

**Hablar** baja el fondo para facilitar la narración. Al terminar, volvé a tocar el control para salir del estado **Hablando (Ducked)**. Esto no graba ni transmite tu voz: controla la atenuación del sonido.

### Mover personajes, objetos y cámara

1. Abrí **Sesión → Compositor** o tocá **Modo Dirección** en la previsualización superior.
2. Seleccioná un personaje u objeto y arrastralo a su lugar. Ajustá tamaño y el orden de frente/fondo según corresponda.
3. **Objeto** permite agregar un elemento de decorado mediante su nombre e imagen independiente.
4. Podés guardar la disposición con **Guardar Preset** y recuperar una con **Cargar**.
**Ejemplo:** colocá al tabernero detrás de una barra y al visitante delante. Si el encuadre queda demasiado cerca, usá **Cámara → Restablecer**.

### Plantillas rápidas de composición (JRPG, Diálogo y Mapa Táctico)

En la barra de modos del Compositor encontrarás accesos directos para organizar la escena como punto de partida:

- **JRPG:** divide a las figuras en dos bandos enfrentados a izquierda y derecha, sugiriendo globos flotantes con cola y sombras elípticas. Si las figuras ya tienen bandos asignados (Héroes/Enemigos), se respeta esa distribución.
- **Diálogo:** destaca a dos protagonistas en primer plano con proporciones cinemáticas y caja de estilo novela visual.
- **Mapa:** reduce las figuras al tamaño de miniaturas compactas (42%) organizadas en cuadrícula regular sobre el mapa táctico de fondo.

**Revisión previa desacoplada:** al tocar una plantilla, una ventana te permite elegir si querés aplicar la **Composición física** (posiciones y escalas), las **Recomendaciones de presentación** (sombras y formato de diálogo), o ambas. La plantilla no sobrescribe tus frases ni elimina figuras existentes.

### Sombras de suelo y anclaje de profundidad

Para evitar que las figuras y tokens parezcan "flotando" en el aire sobre el fondo:

- La app proyecta automáticamente una **sombra elíptica procedural** en la base de apoyo calibrada de cada personaje.
- La sombra escala en anchura según el tamaño de la figura y se atenúa suavemente si la figura se eleva por encima del suelo.
- Podés cambiar el estilo de sombra en el panel de la figura seleccionada entre **Elipse suave**, **Alargada** o **Ninguna**.

### Tácticas y formaciones en escena

Para organizar rápidamente a un pelotón de enemigos o a los aventureros sin tener que acomodar a cada uno a mano:

1. Tocá **Seleccionar varios** en la barra superior del Modo Dirección.
2. Para marcar a todas las figuras presentes en el escenario a la vez, tocá **Seleccionar todos**. También podés tocar cada figura individualmente para sumarla al grupo.
3. Cuando tengas 2 o más figuras seleccionadas, tocá el menú **Formación ▾**:
   - **Fila horizontal:** Despliega a las figuras en una sola línea ordenada, centradas alrededor de la figura principal.
   - **Semicírculo:** Forma un arco envolvente alrededor del centro, ideal para rodear a un prisionero o proteger un umbral.
   - **Flancos (Alas):** Separa al grupo en dos alas simétricas a izquierda y derecha, dejando a la figura ancla en el centro.
   - **Racimo (2 filas):** Organiza a las figuras en dos filas escalonadas y compactas, listas para un avance militar.
4. **Compresión elástica automática:** Si aplicás una formación cerca de un extremo de la pantalla, la app comprime las distancias suavemente para que ninguna figura se salga de los límites del escenario ni quede cortada.
5. **Guardar formación personalizada:** Si acomodaste a tus figuras en una disposición táctica propia (ej. una escolta en cuña o una emboscada dispersa), tocá **Formación ▾ → Guardar formación actual...**, poné un nombre (ej. *«Guardia de honor»*) y confirmá. La formación quedará disponible en el menú para aplicarla a cualquier otro grupo de personajes en cualquier momento.

### Guías magnéticas e imán inteligente

Para alinear figuras con precisión sin tener que medir porcentajes con el ojo:

1. En la barra superior, activá el botón **Imán**.
2. Al arrastrar cualquier figura o grupo de personajes, sentirás que la posición se "imanta" automáticamente cuando estés cerca de puntos clave:
   - **Línea de suelo (0%):** Para que los personajes apoyen los pies exactamente en el suelo del escenario.
   - **Eje central (50%):** Para centrar al interlocutor principal o una criatura monumental.
   - **Tercios de escena (33% y 67%):** Para composiciones visuales equilibradas basadas en la regla de los tercios.
   - **Puntos narrativos guardados:** Para colocar a la figura con exactitud sobre una puerta, mostrador o altar.
3. Al engancharse magnéticamente, la app dibuja una línea guía punteada luminosa con el nombre de la referencia y emite una suave vibración háptica en tu teléfono para confirmar el enganche sin que tengas que apartar la mirada de la escena.
4. Para mover con absoluta libertad continua sin ninguna atracción, simplemente volvé a tocar **Imán** para desactivarlo.

### Seguir en Mesa en vivo

En la barra superior podés activar el conmutador **Seguir en Mesa** (disponible cuando el destino es la Mesa en vivo). Al tenerlo activo, los jugadores ven moverse la figura por el escenario mientras arrastrás tu dedo, con envíos agrupados para que la conexión permanezca fluida. Al soltar, la posición definitiva queda confirmada.

### Duplicar figuras rápidamente

Para añadir refuerzos idénticos durante un combate (por ejemplo varios guardias o lobos) sin tener que buscarlos en la biblioteca ni reconfigurar su tamaño:

1. Tocá la figura en escena.
2. En la barra rápida inferior, tocá **Duplicar**.
3. La app crea una copia a su lado (+6% a la derecha) y numera automáticamente las etiquetas privadas del director (ej. el original pasa a llamarse *«Guardia 1»* y la copia *«Guardia 2»*, *«Guardia 3»*, etc.). Las fichas base de tu campaña no se modifican y aparece un aviso con el botón **Deshacer** por si tocaste por error.

### Ocultación detrás del decorado (Regiones de oclusión)

Cuando un elemento clave del decorado (como un mostrador de madera, un pilar de piedra o una balaustrada) ya forma parte de la imagen de fondo, podés hacer que los personajes queden físicamente detrás sin necesidad de recortar la imagen original en un editor externo:

1. En el **Modo Dirección**, abrí el visor de capas de escena (botón **Capas** en la barra superior o en el panel de personaje).
2. Tocá **Nueva región oclusión**.
3. Escribí un nombre descriptivo (ej. *«Mostrador taberna»* o *«Pilar izquierdo»*) e indicá su posición (`X`, `Y`) y tamaño (`Ancho`, `Alto`) en porcentaje de la pantalla.
4. Asigná el nivel de capa (`zIndex`). Por ejemplo, con capa 15, cualquier personaje con capa 10 quedará oculto por detrás de esa parte del fondo, mientras que un cliente con capa 20 se verá por delante.
5. Tocá **Crear región**.

**Resultado esperado:** la región clona con precisión subpíxel la porción del fondo y se intercala entre las figuras. Los nombres de las regiones de oclusión son privados del director y nunca se muestran al grupo.

### Puntos narrativos de escena (Waypoints)

Para mover personajes rápidamente entre ubicaciones recurrentes de la historia (como *«En la puerta»*, *«Detrás de la barra»* o *«Junto al fuego»*) sin tener que adivinar las coordenadas a mano cada vez:

1. Colocá a una figura en la posición deseada dentro del escenario.
2. Tocá el botón **Más…** en la barra inferior del personaje y buscá la sección **Puntos Narrativos de Escena**.
3. Tocá **Guardar como punto…**, escribí el nombre del punto (ej. *«Entrada principal»*) y confirmá. El punto queda guardado de forma permanente para esa escena.
4. Para mover a cualquier personaje a ese punto, tocalo, abrí **Más… → Mover a punto…** y elegí el destino.
5. Podés elegir entre movimiento **Instantáneo** (teletransporte inmediato) o **Suave (0.4s)** (desplazamiento cinematográfico visible en la Mesa).
6. Si otro personaje ya está ocupando esa ubicación, la ventana te advertirá con un aviso amarillo para evitar solapamientos accidentales.

### Legibilidad de nombres y condiciones

Para evitar que los nombres tapen los rostros o las peanas de criaturas pequeñas o en composiciones apretadas:

1. En **Más… → Posición de la etiqueta**, podés elegir entre:
   - **Auto:** La etiqueta se ubica en la base, pero si hay subtítulos de diálogo activos y el personaje está abajo (`Y < 18%`), la app eleva la etiqueta automáticamente sobre su cabeza para que no quede tapada.
   - **Abajo:** Siempre al pie de la figura.
   - **Arriba:** Siempre flotando sobre la cabeza.
   - **Lateral:** Al costado derecho de la figura, ideal para tokens compactos.
2. Los nombres largos se truncan con puntos suspensivos sin desbordar los márgenes de la figura.
3. Si un combatiente acumula varias condiciones de combate, la Mesa muestra las dos primeras y agrupa las restantes en una insignia compacta `+N` (ej. `+2`) para no saturar la imagen.

En **Presets Luz**, elegí un conjunto y decidí entre **Combinar con Actuales** o **Reemplazar Iluminación**. Las variantes, interacciones, revelaciones y efectos localizados solo aparecen cuando la escena o sus personajes tienen esa información preparada. La creación completa de esos recursos necesita un recorrido específico y no se da por comprobada en esta edición.

<a id="narracion"></a>

## Mostrar diálogos y documentos

### Diálogos y narración

En **Sesión → Diálogos & Narración** podés elegir quién habla, escribir una frase y tocar **Lanzar**. Para reutilizar un guion, usá **Nuevo**, añadí intervenciones, elegí narrador o personaje y completá sus textos. Podés ordenar las frases y probarlas con **Modo Ensayo** antes de **Guardar**.

Al usar una conversación guardada, los controles incluyen **Mostrar** o **Actualizar**, **Anterior**, **Siguiente**, **Completar** (mostrar el texto completo) y **Ocultar**. Una frase también puede tener acciones de cámara o un Momento asociado. **Repetir acciones** vuelve a disparar sus efectos: usalo solo si querés repetirlos.

#### Globos JRPG anclados y cajas de novela visual

- **Globos con cola orientada:** Cuando habla un personaje presente en el escenario, la frase se proyecta en una burbuja JRPG que flota sobre su cabeza con una flecha apuntando a él.
- **Posicionamiento adaptativo:** Si la figura está en la parte superior o con zoom elevado, el globo se acomoda automáticamente en el lateral con más espacio libre o en una caja inferior cinemática para no tapar su rostro ni el título del lugar.
- **Temas estéticos por tokens:** Podés elegir el estilo visual entre *Dorado (Visual Player)*, *Fantasía Clásica* (pergamino y dorados), *JRPG Retro* (borde píxel de 16 bits), *Cyber Neón* (cristal cian translúcido) y *Gótico Oscuro* (sombras y carmesí).
- **Acceso rápido «Hablar…» en la figura:** Al tocar cualquier personaje en el Compositor, podés tocar **Hablar…** para improvisar una frase, ensayarla en privado (**Ensayar (Local)**) o proyectarla directamente a la pantalla de los jugadores (**Publicar en Mesa**).
- **Regla de avance en dos toques:** Mientras el texto se escribe en pantalla (typewriter), una primera pulsación completa la frase entera inmediatamente; una segunda pulsación avanza a la siguiente intervención o cierra el globo, evitando saltear texto importante por error.

Las notas privadas y las ramas de conversación tienen controles separados del texto para jugadores. Escribí allí tus recordatorios y reservá el texto público para lo que querés mostrar. La comprobación de privacidad con dos dispositivos está pendiente.

### Mapas, cartas y pistas: Handouts multi-tipo

Un *handout* es un material visual o escrito que mostrás al grupo para ambientar la aventura: un mapa interactivo, una carta sellada, un pergamino antiguo o una imagen. Se proyecta como una capa flotante sobre la Mesa sin quitar el fondo de la escena, sin mover a los personajes ni interrumpir la música.

1. **Abrir la Biblioteca de Handouts:** en el panel de **Sesión**, tocá **Documentos** (o **Handout en Mesa** si ya hay uno proyectado) para abrir el **Visor y Biblioteca de Handouts**.
2. **Pestañas Biblioteca / Editor:**
   - **Biblioteca:** explorá todos los handouts guardados en tu campaña organizados por categorías: **⭐ Todos**, **🖼️ Imágenes**, **🗺️ Mapas (Fog)** y **📜 Documentos**. Podés buscar por texto o título, duplicar, eliminar o proyectar con un toque.
   - **Subir Imagen / Mapa:** tocá el botón para abrir el selector de archivos de tu teléfono o computadora. La app conserva y proyecta la imagen original completa para que mantenga detalle al ampliarla, y la añade a la biblioteca de tu campaña.
   - **Nueva Carta:** tocá para crear un documento de texto temático desde cero.
3. **Cartas y Documentos Temáticos:**
   - Podés elegir entre 4 soportes visuales: **Pergamino Clásico**, **Grimorio Oscuro** (para magia y misterio), **Papiro Antiguo** o **Carta Real** (con ribetes dorados).
   - Elegí la caligrafía deseada: **Medieval / Gótica**, **Serif Clásica**, **Moderna** o **Máquina de escribir**.
   - Asigná un **Sello de lacre** (elegí entre iconos como flor de lis ⚜️, pergamino 📜, corona 👑, sangre 🩸, escudo 🛡️ o espadas ⚔️) y el nombre de quien firma.
   - La previsualización en vivo te muestra exactamente cómo se leerá el documento en la pantalla de los jugadores.
4. **Mapas con Niebla de Guerra (Fog-of-War):**
   - Usá **Pincel** (con radio regulable) o **Recuadro** para descubrir pasillos o habitaciones a medida que el grupo avanza.
   - Usá **Mover** para desplazar el mapa por la pantalla y los botones de **Zoom (+ / -)** para enfocar detalles clave.
   - Con **Ocultar Todo** volvés a cubrir el mapa completo con niebla, y con **Revelar Todo** descubrís el escenario entero.
5. **Páginas Múltiples:** si un manuscrito o atlas tiene varios folios, usá **Añadir página** y navegá entre ellas con las pestañas superiores. Podés proyectar a la Mesa una página puntual mientras revisás otra en privado.
6. **Proyectar y Retirar:** tocá **Proyectar a la Mesa** (o **Actualizar en Mesa**) para compartir el material. Al terminar el momento narrativo, tocá **Retirar de la Mesa** para que la pantalla de los jugadores regrese con una transición suave a la escena activa.

<a id="combate"></a>

## Dirigir un combate

1. Abrí **Combate** y agregá participantes con **+ Combatiente**, con sus nombres, iniciativas y puntos de golpe.
2. También podés usar **Importar Campaña** para incorporar personajes al combate o **Encuentros Guardados** para recuperar uno preparado. Este **Importar Campaña** es distinto del botón que restaura un archivo de copia de seguridad.
3. Revisá las iniciativas o usá **Tirar Iniciativas**.
4. Tocá **Iniciar Combate**. Cuando corresponda, usá **Desplegar a la Batalla** para llevar los participantes a escena.
5. Avanzá con **Siguiente** y corregí con **Anterior**. Ajustá los puntos de golpe y asigná condiciones a cada participante según lo ocurrido en la partida.
6. **Condiciones y estados:** tocá los iconos de condición (En Llamas, Envenenado, Aturdido, Ciego, Derribado, Apresado, Hechizado, etc.) para agregarlos o quitarlos en un toque. En la Mesa se muestran hasta tres insignias por combatiente; si acumula más, se agrupan en un indicador `+N` para mantener limpia la visualización. Las condiciones marcadas como privadas no se proyectan a la Mesa. La condición «Invisible» no oculta automáticamente el avatar; el aspecto visual y la regla mecánica se gestionan por separado.
7. Revisá el control de visibilidad de HP de cada combatiente para decidir si el grupo ve esa información.
8. Al terminar, tocá **Finalizar Combate**.

Durante el combate, el temporizador de turno ofrece un anillo luminoso y cuenta regresiva local (sin saturar la conexión de red). Permite iniciar, pausar, sumar **30 segundos**, reiniciar y alternar la visibilidad en la Mesa. Al expirar, muestra una señal visual de tiempo cumplido y un aviso sonoro sutil, sin saltar el turno ni penalizar automáticamente al participante.

La vista de Sesión también ofrece cámara de combate en modo **Sugerir**, **Automática** o **Manual** y un botón **Enfocar**.

#### Auras elementales y estado Malherido en el Escenario (Mesa)

Para mantener la inmersión narrativa sin ensuciar la pantalla con números flotantes de daño que rompan la ambientación, las figuras de la Mesa proyectan auras perimetrales luminiscentes sobre la silueta transparente del personaje (`drop-shadow`):

- **En Llamas:** Resplandor ígneo oscilante en tonos fuego anaranjados.
- **Envenenado:** Halo ácido verde esmeralda.
- **Bendito:** Fulgor sagrado en dorado cálido.
- **Aturdido:** Centelleo electro-eléctrico ámbar.
- **Paralizado:** Cristalización azul cian gélida.
- **Malherido (Bloodied):** Cuando la salud de un combatiente desciende por debajo del 50% de sus puntos de golpe máximos, su figura emite un latido rítmico carmesí (*heartbeat pulse*) que comunica tensión dramática visual al grupo sin revelar su valor numérico de vida.

<a id="momentos"></a>

## Momentos y favoritos

Un **Momento** es una secuencia dramática preparada: por ejemplo, oscurecer la pantalla, lanzar un relámpago con trueno, cambiar de fondo y proyectar el discurso de un villano.

### Diseñar y organizar la secuencia

1. Abrí **Momentos → + Nuevo Momento** (o tocá **Editar** en uno existente).
2. Escribí el nombre y descripción del momento.
3. Usá **Agregar Paso** para sumar acciones. En cada tarjeta de paso podés:
   - **Reordenar y duplicar:** tocá las flechas `▲` y `▼` para mover un paso hacia arriba o abajo, o el botón de copia para duplicarlo con todos sus efectos.
   - **Modo de avance (Auto vs Manual):** elegí **⏱️ Auto** y definí los segundos de espera para que avance solo, o **👆 Manual** para pausar la secuencia y esperar tu toque antes de disparar el siguiente efecto.
   - **Efectos visuales y sonoros:** activá **Blackout**, **Rayo**, **Temblor** y elegí un sonido de impacto (**SFX**) como trueno, rugido, choque de espadas o latido.
   - **Cambio de escenario con miniatura:** seleccioná un escenario de la campaña; verás una miniatura en miniatura del fondo elegido directamente en la tarjeta.
   - **Diálogo en pantalla:** escribí el nombre del orador y el texto del parlamento para que aparezca proyectado en la Mesa de los jugadores con tipografía cinematográfica.
4. Guardá el Momento tocando **Crear Momento** o **Guardar Momento**.

### Ejecución en vivo y HUD de control

- Tocá **Ejecutar en Vivo** para reproducir la secuencia inmediatamente en la Mesa de los jugadores (o **Cargar Borrador** para revisar el resultado final en tu panel antes de proyectar).
- Mientras la secuencia está en curso, aparece un **HUD flotante** en la parte inferior del panel del Director con:
  - **Barra de progreso y contador:** visualiza el paso actual y el total (ej. `2/4: Revelación del Monstruo`).
  - **Estado en vivo:** indica si está esperando el temporizador, si está pausada o si está esperando el toque del Director (`Esperando toque`).
  - **Siguiente Paso:** adelanta inmediatamente al próximo paso sin esperar el temporizador.
  - **Pausa / Reanudar:** congela la cuenta regresiva temporal para darte tiempo a narrar y la retoma cuando estés listo.
  - **Cancelar:** detiene la secuencia al instante y restaura el estado exacto de la Mesa previo a la ejecución.

### Favoritos

En la barra de favoritos de **Sesión**, abrí la gestión de favoritos, agregá escenas, momentos o sonidos y tocá **Guardar Favoritos**. Un favorito funciona como un acceso rápido de un toque para momentos dramáticos frecuentes.

<a id="biblioteca"></a>

## Gestionar preparaciones y reutilizar sesiones

El panel del director muestra una cabecera con el nombre de la preparación activa. Tocalo para renombrarlo. El indicador a la derecha confirma el estado del guardado automático: **Guardando…**, **Guardado** o **Error de disco**.

Para abrir la **Biblioteca de Sesiones y Partidas**, tocá el botón **Sesiones** en la cabecera del panel. Para abrir el gestor de paquetes de recursos visuales (.vppack), tocá el botón **Packs** (con icono de paquete).

### Biblioteca unificada y selector de campaña

La Biblioteca permite encontrar preparaciones de la campaña activa o de todas las campañas registradas en el dispositivo:

- **Selector de campaña:** en la barra superior podés alternar entre ver la campaña actual o **Todas las campañas**. La app recuerda tu última selección sin alterar la campaña activa en la mesa.
- **Búsqueda profunda:** el campo de búsqueda filtra en tiempo real por nombre de preparación, notas secretas del director, nombres de escenas (tanto en borrador como congeladas) y nombres de personajes.
- **Etiquetas (#tags):** si tus sesiones tienen etiquetas, una fila de botones te permite filtrar con un toque todas las preparaciones de una temática determinada.
- **Miniaturas y datos en tarjeta:** cada preparación muestra una miniatura de su fondo principal, la campaña a la que pertenece, número de sesión, última fecha de edición y su estado de respaldo.
- **Escenas del Taller:** la tarjeta indica cuántas copias de escenas difieren de la versión actual en la campaña. En **Más acciones**, elegí **Actualizar escenas desde el Taller** y confirmá. Se reemplazan esas copias, incluidos sus cambios locales; el borrador y lo publicado a la Mesa no cambian. Las escenas propias de la preparación que no tienen una escena equivalente en la campaña se conservan.
- **Plantillas entre campañas:** podés consultar la lista de plantillas de cualquier campaña y tocar **Usar Plantilla** para crear una nueva preparación en tu campaña actual como copia independiente, sin alterar la plantilla original.

### Pestañas de la biblioteca

| Pestaña | Qué contiene |
| --- | --- |
| En preparación | Preparaciones que todavía no se publicaron a la Mesa. |
| En curso | Sesiones que ya tuvieron contenido publicado a los jugadores. |
| Finalizadas | Sesiones cerradas pero conservadas para referencia o duplicar. |
| Archivadas | Sesiones que ya no necesitás en la lista activa. |
| Plantillas | Diseños de sesión limpios listos para instanciar en cualquier campaña. |
| Papelera | Elementos eliminados de forma recuperable. |

### Acciones disponibles sobre cada preparación

- **Preparación:** carga el borrador guardado en el modo Preparación del panel. Es completamente independiente de los cambios posteriores en la campaña (conserva su propia versión congelada de escenas, personajes, conversaciones y documentos). No publica nada a la Mesa hasta que usás **Publicar Todo** o **Publicación Selectiva**.
- **Continuar:** disponible en sesiones en curso o finalizadas. Restaura el último estado publicado a la Mesa para reanudar la partida exactamente donde quedó.
- **Siguiente entrega (mismo grupo):** prepara la continuación directa de la historia para la misma mesa de juego. Hereda todas las consecuencias del mundo, las revelaciones descubiertas, el inventario y las notas. Podés elegir si conservar el daño recibido por los monstruos y NPCs (para encuentros a medio resolver) o curarlos. Avanza el número ordinal (`Sesión N+1`) y arranca en modo Preparación con la Mesa en blanco, lista para planificar sin proyectar nada a los jugadores.
- **Jugar con otro grupo (nueva línea de partida):** bifurca la preparación para dirigir la misma aventura a un grupo de jugadores diferente. Asigna un identificador de grupo nuevo e independiente, de modo que sus decisiones no se mezclen. Reinicia automáticamente las identidades reveladas (los personajes vuelven a mostrarse como siluetas y alias misteriosos para proteger la sorpresa), restaura la salud de los enemigos y limpia el combate, pero mantiene intactos los mapas, los props decorados, las puertas secretas abiertas intencionalmente, las luces y la música.
- **Duplicar:** crea una copia con identificadores nuevos. Podés excluir el progreso de combate, las condiciones activas y elegir si restaurar o conservar los puntos de vida de Monstruos y NPCs (útil para ensayar variantes tácticas).
- **Puntos de control:** permite consultar los checkpoints vinculados a la sesión y **Restaurar como copia**, generando una nueva preparación sin sobrescribir la actual ni emitir a la Mesa.
- **Guardar como plantilla:** genera una versión reutilizable limpia: elimina HP perdidos, combate activo y condiciones transitorias.
- **Presets de Escena Completa:** permite reutilizar un escenario entero (fondo, personajes colocados, props, luces con efectos de parpadeo, partículas, música ambiental, interacciones y diálogo vinculado). Al insertarlo en una preparación, todos sus identificadores se reasignan automáticamente para no colisionar con elementos existentes y se cargan siempre en Preparación (borrador), sin publicar ni reproducir audio en la Mesa.
- **Exportar (.vpp.json):** abre el **Diagnóstico de Exportación (Pre-Flight)**, que comprueba si todos los fondos, retratos, props, música, efectos y documentos están disponibles localmente. Intenta descargar los archivos remotos y te indica claramente si es un **Paquete 100% Autocontenido para uso sin internet** o una **Exportación Incompleta** con listado de faltantes. Si la biblioteca conserva el original de una imagen, el paquete también lo incluye para reutilizarlo con esa calidad al restaurarlo en otro dispositivo.
- **Archivar:** mueve la sesión a la pestaña Archivadas sin borrar sus datos.
- **Enviar a papelera:** realiza un borrado seguro (soft-delete), moviendo la sesión a la pestaña **Papelera**. Podés restaurarla en cualquier momento o vaciar la papelera de forma permanente.

### Indicadores de respaldo exterior

En la cabecera del panel y en las tarjetas de la Biblioteca verás el estado de tu preparación:

- **Solo local:** la preparación existe únicamente en el almacenamiento local del navegador de este dispositivo. Nunca se ha exportado un paquete `.vpp.json`.
- **Sin respaldar:** la preparación fue exportada anteriormente, pero hiciste cambios locales posteriores que todavía no están en ningún archivo exterior.
- **Respaldado:** tenés un archivo `.vpp.json` externo al día con tu última modificación. Si todos los archivos están incrustados, la etiqueta indica respaldo 100% sin conexión; si algún recurso depende de un enlace remoto externo, el sistema lo indica como respaldo parcial.

### Crear una preparación nueva

1. En la Biblioteca, escribí el nombre en el campo **Nombre de nueva preparación** y tocá **Nueva preparación** o pulsá Enter.
2. La nueva preparación aparece en la pestaña **En preparación** y se convierte en la activa del panel.

### Importar una preparación y trasladar entre dispositivos (PC ↔ Móvil)

1. En la Biblioteca, tocá **Importar** y seleccioná el archivo `.vpp.json`.
2. La app abre la **Inspección de Importación (Diff Review)** antes de guardar nada en tu dispositivo.
3. **Control de Versiones y Conflictos:** Si ya existe una versión de esa sesión en tu dispositivo, el sistema compara las fechas y revisiones. Si tu copia local tiene partidas o avances más recientes, la app te avisa que sobrescribir borraría progreso jugado y te recomienda **Importar como copia paralela**.
4. Podés verificar si el paquete es completo para uso sin conexión, cuántas escenas y personajes incluye y si hay discrepancias.
5. Tocá **Importar como copia independiente (Recomendado)** para incorporar la preparación sin pisar tus escenas existentes ni emitir nada a la Mesa.

### Actualizar una sesión desde una plantilla maestra (Comparación granular)

Si mejoraste la plantilla de una aventura (por ejemplo, añadiendo un mapa secreto o un diálogo nuevo) y querés aplicar esas mejoras a una partida que ya empezaste:

- **Inspección de diferencias:** la app compara tu preparación con la plantilla y te muestra qué elementos son nuevos, cuáles fueron modificados y cuáles son idénticos.
- **Elección granular:** para cada escena o conversación modificada podés decidir si conservar tu versión (`keep_session`), actualizar a la versión de la plantilla (`overwrite_with_template`) o crear una copia paralela (`create_copy`).
- **Punto de control automático previo:** antes de aplicar los cambios, el sistema crea un checkpoint automático de seguridad por si querés revertir la sincronización.
- **Protección del progreso jugado:** no resetea los puntos de vida perdidos en combate, las condiciones activas ni las notas o revelaciones que tu grupo ya descubrió.

### Evaluación pre-partida («Lista para jugar») con soluciones en un clic

Antes de iniciar la sesión, podés pulsar **Evaluar** junto al nombre de la preparación. El sistema comprueba cuatro aspectos clave y ofrece botones de acción directa para resolver cualquier problema:

1. **Escena preparada para proyección:** verifica que haya un escenario cargado en Preparación. Si falta, ofrece **Elegir Escena de Inicio**.
2. **Activos para uso sin conexión:** comprueba que todos los fondos, retratos, props y música estén en el almacenamiento local. Si detecta enlaces externos, ofrece **Descargar Recursos Faltantes**.
3. **Retratos e identidades:** detecta personajes colocados en escena sin imagen de avatar y ofrece **Asignar Retratos Faltantes**.
4. **Protección de diálogos:** comprueba que las conversaciones y documentos estén congelados de forma independiente.

### Confianza de archivos, auditoría de espacio y sincronización entre dispositivos

- **Detección de ramas divergentes (dos dispositivos):** si modificaste la preparación por separado en tu PC y en tu móvil partiendo de la misma revisión, la app detecta la divergencia concurrente y no permite que la hora del reloj sobrescriba silenciosamente tus cambios; te recomienda importar como copia paralela.
- **Exportación limpia sin enlaces temporales:** al exportar `.vpp.json`, la app convierte cualquier referencia temporal `blob:` en datos base64 persistentes. El paquete se puede abrir en cualquier computadora limpia sin conexión a internet y tras reiniciar la app.
- **Importación transaccional protegida:** la carga de un paquete se procesa como una transacción única. Si el archivo está corrupto o se interrumpe, se cancela todo el proceso sin dejar archivos huérfanos ni preparaciones a medio importar.
- **Auditoría de espacio y eliminación segura de huérfanos:** estima el espacio de imágenes, originales conservados, miniaturas, videos y sonidos. Reconoce un recurso en uso aunque una escena apunte a su archivo original, a la copia optimizada o a una miniatura; también distingue los archivos retenidos en la papelera o en puntos de control históricos. Podés elegir qué candidatos eliminar; antes de borrarlos la app vuelve a comprobar sus referencias y conserva los que ya estén vinculados.
- **Copia de comprobación de respaldo:** permite verificar un archivo de respaldo importándolo como copia aislada (`[Comprobación]`), comprobando su integridad sin alterar la campaña activa ni proyectar nada a la pantalla de los jugadores.
- **Migración explícita de preparaciones antiguas:** si cargás una preparación previa a los snapshots inmutables, la app la migra de forma explícita registrando la fecha y una nota informativa, protegiendo la línea base sin falsear que sea la versión original si la campaña cambió.

### Chequeo previo: «Lista para jugar»

Antes de comenzar la partida podés comprobar el estado de preparación de tu sesión. El chequeo evalúa 4 aspectos:

1. **Escena preparada:** confirma que haya una escena inicial lista para proyectar a la Mesa.
2. **Archivos sin conexión:** verifica que el 100% de los fondos, retratos, props y música estén guardados localmente en el dispositivo (sin depender de internet).
3. **Retratos y personajes:** comprueba que ningún personaje en escena tenga el retrato roto o vacío.
4. **Protección de diálogos:** verifica que las conversaciones y documentos estén congelados de forma independiente.
Si todo está en orden, el indicador confirma **«Sesión lista para jugar sin conexión a Internet»**.

### Reutilizar escenas completas mediante Presets (Guardar e Insertar)

Podés guardar cualquier escena que tengas armada en tu borrador como una pieza independiente para reutilizarla en otras sesiones o campañas:

Este **Preset** se inserta en el borrador de una sesión. Para guardar una escena dentro de una campaña y crear otra escena a partir de una copia, usá **Guardar como plantilla** en el **Estudio de Escena**.

1. **Guardar Preset:** En el panel de sesión, junto a la siguiente escena en preparación, tocá **Guardar Preset**. Escribí un nombre, una descripción y etiquetas (por ejemplo: `taberna, noche, social`). Si la escena tiene un diálogo asociado, podés vincularlo. El preset guarda el fondo, los personajes, los props decorativos, las luces, las partículas y el audio ambiental.
2. **Insertar Preset:** Tocá **Insertar Preset...** para abrir la biblioteca de escenas reutilizables.
   - **Análisis de dependencias:** La app revisa los archivos del preset antes de tocar nada y te muestra si está 100% listo sin conexión o si hay recursos faltantes.
   - **Resolución de personajes y diálogos:** Si un personaje o conversación ya existe en la campaña de destino, podés elegir entre **«Reutilizar existente»** o **«Crear copia independiente»**.
   - **Añadir como Escena Nueva:** Agrega la escena a la preparación de la sesión sin borrar lo que estabas haciendo.
   - **Reemplazar Borrador:** Reemplaza la composición actual en preparación. Crea automáticamente un punto de control previo por si querés deshacer el cambio.
   - **Protección de la Mesa:** Las operaciones con presets se realizan exclusivamente en tu borrador. No emiten nada a la pantalla de los jugadores ni reproducen sonido.

### Packs de Recursos Visuales Instalables (.vppack)

Visual Player permite empaquetar, comprimir a WebP e instalar colecciones curadas de imágenes (fondos, personajes, tokens tácticos y assets decorativos) para disponer de miles de recursos sin conexión y sin sobrecargar la memoria del dispositivo:

1. **Gestor de Packs de Recursos:**
   - Accesible directamente tocando el botón **Packs** en la barra superior del panel (junto a **Sesiones**), desde la pestaña **Campaña y biblioteca** mediante la tarjeta de recursos, en la vista del **Taller** (pestaña Banco de Recursos) mediante el botón **Instalar Packs de Recursos (.vppack)**, y en móviles desde **Herramientas de mesa → Packs de recursos**.
   - **Instalación táctil o por arrastre:** Arrastrá o seleccioná cualquier archivo `.vppack` (o `.json` de paquete). La app indexa los recursos en lotes de 15 elementos en segundo plano con liberación del hilo de ejecución, mostrando una barra de progreso fluida en tiempo real con el porcentaje, conteo de activos procesados y tamaño en MB. No congela la pantalla ni satura la memoria incluso en paquetes grandes de más de 38 MB o cientos de imágenes.
   - **Tarjetas de información:** Muestra carátula, autor, categoría (*Fondos*, *Personajes*, *Tokens*, *Props*, *Assets* o mixto), cantidad de recursos y tamaño en MB.
   - **Ver contenido del pack con paginación protegida:** Tocá el icono del ojo en cualquier paquete instalado para abrir la vista previa de sus miniaturas y nombres. Para cuidar la memoria de tu dispositivo y evitar cuelgues, carga inicialmente 24 recursos con botones para **Cargar más (+24)** o **Mostrar todos**.
   - **Desinstalación limpia con 1 toque:** El botón de la papelera elimina por completo todos los recursos asociados a ese paquete de la base de datos local (IndexedDB) tras confirmación, liberando espacio al instante.

2. **Filtro por Colección / Pack en el Selector Visual:**
   - En la pestaña **Mi Biblioteca** al elegir un fondo de escena, retrato o prop, un menú desplegable permite filtrar entre **Todas las colecciones**, un pack específico instalado (ej. *Czepeku: Monstruos D&D*, *Mapas de Fantasía: DM Andy*) o **Sin pack / Subidos manualmente**.
   - Los recursos pertenecientes a un paquete exhiben un distintivo dorado **Pack** en su miniatura para facilitar su reconocimiento.

3. **Uso rápido durante la sesión:**
   - En el **Panel Modular**, abrí la solapa derecha **Mesa / Recursos** y buscá en **Packs instalados**.
   - Usá los filtros **Fondos**, **Personajes**, **Tokens** y **Assets** para reducir la lista mientras dirigís.
   - Tocá **Usar fondo** para cambiar el fondo de la Mesa, **Invocar** para colocar un personaje o token, o **Colocar** para agregar un asset como objeto en la escena. Los recursos que muestran **Original completo** usan esa fuente al colocarse; los packs que no incluyen el original usan su versión optimizada.
   - Esta acción actúa en vivo desde el Control. Si querés preparar sin mostrar al grupo, hacelo desde el **Taller de Preparación** o desde el modo **Preparación** antes de publicar.

4. **Herramienta de Creación de Packs (CLI):**
   - Desde la terminal de la computadora, ejecutá `npm run pack:create` (o `node scripts/create-vppack.mjs`).
   - El asistente interactivo te permite explorar tus carpetas locales (por ejemplo `I:\TTRPG\Visuales`), elegir una categoría o autor, ajustar la resolución máxima (ej. 512 px para tokens, 1920 px para fondos) y la compresión WebP, generando automáticamente el archivo `.vppack` optimizado en la carpeta `packs/` y en `I:\TTRPG\Visuales\Packs_VP\`. Si querés que quienes instalen el pack también puedan usar la fuente completa al colocar una imagen, agregá `--keep-original` al comando (con npm: `npm run pack:create -- --keep-original`); el generador estima cuánto suman los originales antes de procesarlos y el pack final pesará más.
   - La carpeta `packs/` queda solo en tu computadora: Git la ignora y los archivos `.vppack` ya no se suben al repositorio de GitHub, porque pesan más de 100 MB y contienen arte de otros autores. Para pasarlos a otro dispositivo, copiá el `.vppack` a la carpeta compartida de Google Drive (`G:\Mi unidad\4.Juegos de Rol\0.Visual player`, el asistente lo hace solo si la encuentra) y desde ahí instalalo con el botón **Packs**.
   - Los nuevos packs clasifican mejor su contenido según carpeta y nombre: fondos como **background**, figuras de elenco como **character**, criaturas como **token** y objetos decorativos como **asset**. Esa clasificación decide qué acción rápida aparece en el Control.

<a id="continuidad"></a>

## Continuar la historia entre partidas

### Diario y preparación de sesión

En **Sesión → Diario** encontrás **Lo que saben**, **Cómo quedó el mundo** y **Pendiente próxima sesión**. Podés añadir pistas, consultar descubrimientos y guardar notas para la próxima partida. Separá la descripción pública de las notas privadas.

En **Preparar Sesión**, recorré los pasos con **Siguiente**: revisá los conocimientos del grupo, las notas, qué estados conservar o reiniciar y la escena inicial. Revisá el resumen antes de **Cargar en Staging (Modo Seguro)**. Después comprobá el borrador y publicalo cuando empiece la partida.

### Jugar con otro grupo (Configuración Inicial Fiel y Protección de la Mesa)

Cuando dirigís la misma aventura para un grupo diferente, no querés rehacer la preparación desde cero ni spoilear la trama:

1. **Fijar Configuración Inicial:** En la cabecera del panel de sesión, el botón **Fijar Inicial** registra el estado actual de tu borrador como la línea base intencional de la aventura. El autoguardado durante la partida nunca modificará esta configuración.
2. **Bifurcar para otro grupo:** En la Biblioteca de Sesiones, tocá los tres puntos de la sesión y elegí **Jugar con otro grupo**.
3. **Restauración Fiel del Estado Preparado:** La nueva sesión arranca con los estados iniciales intencionales:
   - **Personajes conocidos:** Si el tabernero era conocido de antemano por el grupo, sigue estando descubierto.
   - **Misterios protegidos:** Los personajes o villanos que el grupo anterior desenmascaró vuelven a su silueta oculta y a su alias enigmático.
   - **NPCs heridos preparados:** Si preparaste a un guardia patrullero herido con 12 de 25 HP por una emboscada inicial, la nueva partida arranca con sus 12 HP preparados (no se cura mágicamente al 100% ni arranca con el daño de la partida anterior).
   - **Entorno preparado:** Las puertas o cofres que el grupo anterior abrió vuelven a su estado cerrado preparado.
   - **Diario limpio:** Las notas privadas, diario y decisiones del grupo previo quedan excluidos.
4. **Protección de la Mesa Conectada:** La nueva sesión arranca en modo **Preparación con la Mesa en blanco (sin publicar)**. Aunque los jugadores estén mirando la pantalla grande, no se proyectará nada ni se revelará la escena hasta que el director decida tocar **Llevar a la Mesa (ACK)**.

### Resumen de apertura y crónica escrita

En **Crónica**, usá **Generar desde Diario** o **Añadir Diapositiva**. Revisá títulos, textos e imágenes; podés ordenar las diapositivas y **Guardar en Campaña**. **Proyectar a la Mesa** muestra el resumen y **Cerrar Crónica en Mesa** lo retira.

En **Exportar Crónica**, revisá **Editar Borrador** y **Vista Previa (.md)**. Elegí **Copiar Texto**, **Descargar Markdown (.md)** o **Imprimir / PDF**. Esta última opción usa la impresión del navegador; guardar como PDF depende de las opciones del dispositivo. **Compartir** aparece cuando el dispositivo ofrece esa función.

Revisá el texto final antes de compartirlo, especialmente si agregaste contenido a mano. Una crónica escrita sirve para leer la historia; para recuperar una campaña usá su exportación de seguridad.

<a id="guardar"></a>

## Guardar, exportar y recuperar

### Respaldos Completos Autónomos (.vpbackup)

Para no depender de cables, computadoras ni comandos de terminal, Visual Player incluye un sistema de **Respaldos Autónomos**:

1. **Dónde se encuentra:**
   - Entrá al **Taller de Preparación** y tocá el botón **[Respaldos]** (disponible en la cabecera superior junto a la campaña y en la barra de Escenas Preparadas).
2. **Exportar Copia de Seguridad:**
   - En la pestaña **Exportar Respaldo**, verás un resumen de los elementos que se incluirán (campañas, escenas, personajes y fotos de la galería local).
   - Tocá **Exportar Copia (.vpbackup)** para generar y descargar un único archivo comprimido.
   - Podés guardarlo en la carpeta Descargas de tu teléfono o compartirlo por mensajería o nube a otro dispositivo.
3. **Restaurar una Copia:**
   - En el modal de respaldos, tocá la pestaña **Restaurar Copia**.
   - Tocá el área de selección para elegir tu archivo `.vpbackup` desde el almacenamiento del teléfono.
   - **Inspección Pre-vuelo Automática:** Antes de tocar tus datos, la app verifica la firma de integridad (código SHA-256) y te muestra qué contiene el archivo (cantidad de campañas, escenas y fotos).
   - **Tres Modos de Restauración según tu necesidad:**
     - **Crear Copias (Más seguro, recomendado):** Si ya tenés una campaña con el mismo nombre, le asigna identificadores nuevos e independientes para que no pierdas nada de tu trabajo actual.
     - **Fusionar y Actualizar:** Conserva tus datos actuales y añade únicamente los elementos nuevos o actualizados que vengan en el archivo.
     - **Sobrescribir Todo:** Reemplaza la biblioteca local completa por los datos del respaldo. Útil cuando cambiás de teléfono o querés restaurar un estado limpio exacto.

### Copia de seguridad individual de campaña

En **Campañas → Exportar** podés descargar una campaña puntual en formato `.json`. Guardala con un nombre y fecha reconocibles. **Importar** permite cargarla individualmente. Recordá que los archivos `.json` individuales no siempre incluyen los archivos pesados de imágenes locales, mientras que el paquete `.vpbackup` empaqueta la biblioteca multimedia completa.

### Elegir escena con el buscador

Con muchas escenas, es más rápido buscar que deslizar el carrusel:

1. En la tarjeta **Mapa y escena** tocá **Escenas** o la flecha **›**. También podés tocar el nombre del mapa, arriba del visor.
2. Se abre **Elegir escena**, con la miniatura de cada una. Escribí parte del nombre, o el de un personaje, una imagen o una variante. No hace falta poner acentos, y podés combinar palabras: *«bosque cofre»*.
3. Tocá **Lanzar**. La escena aparece en la Mesa y el selector se cierra.

- **Favoritas:** tocá la estrella para que esa escena aparezca primero. Es la misma estrella del carrusel. **Favoritas** muestra solo esas.
- **Sin cambiar la Mesa:** en una pantalla ancha, el botón con hoja y lápiz, al lado de **Lanzar**, la deja en el borrador. En el celular, pasá primero a **Preparación**: el botón cambia a **Al borrador**.
- **Nueva escena** y **Editar o eliminar** están abajo. Con el celular en horizontal no se muestran, para dejar lugar a la lista.

*Ejemplo:* los jugadores vuelven a una cripta de hace tres sesiones. Tocá el nombre del mapa, escribí *«cripta»* y tocá **Lanzar**.

### Volver a lo preparado

Si durante la partida cambiás el clima, la luz, el encuadre, las figuras o las imágenes de una escena, la app la recuerda **como la jugaste**: al volver, la encontrás igual que la dejaste. Lo que habías preparado antes no se pierde.

- **En el control:** cuando la escena activa es distinta de lo preparado, la tarjeta **Mapa y escena** muestra **Cambió durante la partida**. Tocá **Volver a lo preparado** y confirmá con un segundo toque. La Mesa cambia en el momento (en **Preparación**, cambia el borrador).
- **Al pasar a otro mapa:** la primera vez que una escena queda distinta, un aviso te lo dice y ofrece **Volver a lo preparado** para esa escena, sin cambiar lo que ve la Mesa.
- **En el Taller:** esas escenas llevan la etiqueta **Cambió en la partida**. La opción está en **Más acciones** (`…`).

El aviso de confirmación incluye **Deshacer**. Mostrar u ocultar elementos no cuenta como cambio: para eso está **Restablecer**, que solo vuelve a ocultar lo que preparaste oculto.

**Cuándo cambia lo preparado:** al tocar **Guardar** en la tarjeta del mapa, o al guardar desde el Estudio o el lienzo táctil, lo que hay en ese momento pasa a ser lo nuevo preparado. **Guardar en mapa** y **Guardar efectos** hacen lo mismo solo con las imágenes o con el clima y la luz. Los botones del control muestran **Deshacer** en el aviso.

*Ejemplo:* en la taberna se desató un incendio y la dejaste de noche y con brasas. La semana siguiente la querés como al principio: entrá, tocá **Volver a lo preparado** y confirmá.

### Deshacer y puntos de restauración (Checkpoints)

- **Deshacer / Rehacer:** recorren cambios del estado de la sesión. También aparecen los atajos **Ctrl+Z** y **Ctrl+Y**. Al eliminar una escena, el aviso ofrece **Deshacer** durante unos segundos y la devuelve a su lugar en la lista; después ya no se puede. No supongas que revierten otras eliminaciones en la biblioteca o un efecto sonoro que ya se escuchó.
- **Historial:** permite revisar las acciones registradas.
- **Guardar estado rápido (📌 Guardar estado):** en la barra superior de Sesión del Director (disponible en **Hoy juego**, **Panel Modular** y **Consola Clásica**), tocá **📌 Guardar estado** en cualquier momento para capturar una instantánea completa de la sesión: la escena activa, la posición exacta de cada personaje y token, el estado del combate (ronda, turno, orden de iniciativa, puntos de vida y condiciones activas) y la música ambiental.
- **Puntos automáticos durante el combate:** cada vez que avanzás el turno con **Siguiente turno** durante una batalla activa, el sistema guarda automáticamente un punto de control con el detalle exacto (ej. *«Turno: Ronda 2 - Turno 1 (Valeros)»*). Para no sobrecargar el almacenamiento, la app conserva automáticamente los 5 puntos más recientes por campaña y preserva siempre los guardados manuales.
- **Retomar sesión desde el Lobby:** al abrir Visual Player en el dispositivo del Director, si existe un punto de control reciente (de las últimas 48 horas), verás una tarjeta destacada con la miniatura del escenario, el nombre de la escena, la cantidad de personajes, el estado de combate y de la música, y el botón **Retomar Sesión** para entrar directamente a dirigir donde quedaste. Podés tocar **Previsualizar** para ver todos los combatientes y detalles antes de restaurar.
- **Puntos de Restauración (Checkpoints):** tocá el botón **Puntos** en la cabecera de Sesión para abrir el gestor. La pestaña inicial **⭐ Recientes (5)** te muestra los últimos puntos cronológicos con sus miniaturas, etiquetas de combate y audio. Al pulsar **Restaurar**, la app restablece la escena y reanuda inmediatamente la reproducción de música si estaba sonando.
- **Reanudar conexión:** aparece en el inicio si se detecta una sesión interrumpida. Retoma el rol y la sala registrados; comprobá después la conexión y el contenido recuperado.
- **Borrador automático de la preparación:** el panel guarda el estado de Preparación cada vez que hacés un cambio. Al reabrir la app, encontrás el borrador exacto donde lo dejaste, sin necesidad de hacer nada adicional.

**Reset Demo** borra las campañas y otros registros de biblioteca para cargar la demostración. No lo uses como solución a una desconexión ni antes de exportar las campañas que quieras conservar.

### Controles de emergencia

En la barra de emergencia, **Blackout** requiere tocar una vez y luego **¿Confirmar?** para ocultar la pantalla. **Encender** vuelve a mostrarla. **Parar Momento** aparece mientras hay una secuencia en marcha.

El control **Mute Total** se ofrece para silenciar y cambia a **Reactivar**. En esta revisión solo se confirmó en código su cambio sobre el audio ambiental; está pendiente verificar que detenga todos los canales y efectos. Para efectos en curso, revisá también **SFX Pad → Detener SFX**.

<a id="problemas"></a>

## Problemas habituales

| Qué pasa | Qué revisar |
| --- | --- |
| El panel del director queda en blanco al conectar | Recargá la app y volvé a entrar con el código de la Mesa. Si persiste, registrá en qué paso ocurre para revisar el fallo. No uses Reset Demo: borra contenido y no es una reparación del panel. |
| La cámara no lee el QR | Podés introducir el código de sala a mano o usar **Subir Foto del Código QR**. |
| El control no conecta | Revisá que la Mesa siga abierta, que el código coincida y si falta **Aprobar Master**. Consultá el estado de conexión y **Reconectar Ahora** cuando esté disponible. |
| No encuentro el QR | En la Mesa, buscá **Ver QR** o **Mostrar Código QR y PIN**. |
| Un cambio no aparece en la Mesa | Revisá si quedó en **PREPARACIÓN**, si falta publicarlo y si el control muestra **Sin Mesa**. |
| No se escucha música | Habilitá sonido en la Mesa, revisá su volumen, que la escena tenga audio, que esté en reproducción y que no esté silenciado. |
| Se escucha en el control pero no en la Mesa | Revisá si activaste el ensayo privado. También comprobá el sonido y la conexión de la Mesa. |
| No carga una imagen o una pista | Revisá el enlace y su disponibilidad desde el dispositivo que debe mostrarla o reproducirla. |
| Aparece «No se pudo abrir esta ventana» | La ventana todavía no se había descargado y falló la conexión a Internet. Revisá la conexión y volvé a abrirla. |
| Todo se ve negro | Revisá si está activo **Blackout** y tocá **Encender**. |
| Falta un botón avanzado | Algunas opciones requieren personajes, un combate activo o recursos configurados. Probá la vista indicada en el catálogo; la disposición en celular está pendiente de comprobación. |
| El personaje quedó fuera del encuadre | Usá **Cámara → Restablecer** y revisá su posición en el Compositor. |
| No veo mis campañas en otro dispositivo | Los datos son locales. Usá una copia exportada para trasladar la campaña. |
| Aparece «Aviso de compatibilidad de versión» | El control y la Mesa ejecutan versiones con protocolo distinto o la Mesa carece de funciones recientes. Actualizá la app del dispositivo rezagado al concluir la sesión. |
| El botón Atrás de Android no cierra la app | El botón Atrás está protegido para evitar pérdidas de datos: primero cierra el teclado, luego menús o ventanas emergentes y finalmente pide confirmación antes de salir. |

### Modo Dirección Táctil y Composición de Escenas

### Plantillas de composición: JRPG, diálogo y mapa táctico

En el compositor, debajo de la vista previa, encontrás tres botones: **JRPG**, **Diálogo** y **Mapa**. Son puntos de partida; no crean ni borran figuras y podés mover cada una después.

- **JRPG:** coloca la primera mitad de las figuras de la lista a la izquierda y el resto a la derecha, enfrentadas. Ordená la lista o ajustá las figuras si querés cambiar quiénes forman cada bando.
- Si asignás **Equipo** a una figura desde su panel (**Aliados**, **Enemigos** o **Neutral**), **JRPG** usa esos equipos en lugar del orden de la lista. Los enemigos van a la derecha; aliados y neutrales, a la izquierda.
- **Diálogo:** destaca las dos primeras figuras a cada lado, como una escena de novela visual. Las demás quedan más pequeñas detrás.
- **Mapa:** reduce las figuras y las reparte sobre una cuadrícula regular. Elegí primero el mapa como **Cambiar Fondo** y usá retratos o PNG transparentes como miniaturas/tokens. Activá **Cuadrícula** para proyectarla también; podés elegir **Cuadrada** o **Hexagonal**. Con la cuadrícula activa, el editor usa un lienzo táctico: tocá un token para seleccionarlo y arrastralo; al soltarlo se alinea a la celda más cercana. Un token bloqueado no se puede mover. Al seleccionar un token, aparece la distancia en celdas hasta el enemigo de equipo distinto más cercano; es una ayuda de posicionamiento y no aplica daño ni movimiento automáticamente.

Después de aplicar una plantilla, revisá el encuadre y tocá **Guardar Composición** si querés reutilizarla. En **Cambios en directo**, la distribución aparece automáticamente en la Mesa mientras editás y **Listo** solo cierra el compositor. En **Preparación**, la distribución permanece en el borrador hasta que la publiques. Ninguna plantilla modifica puntos de golpe, iniciativa ni el combate activo.

Al cargar una **Composición Guardada**, Visual Player intenta recuperar de **Mi Biblioteca** la versión original de sus retratos y props antiguos cuando está disponible. Los objetos de **Biblioteca de Campaña** también usan la imagen original disponible al agregarlos al lienzo.

Podés colocar y dirigir a tus personajes directamente sobre la pantalla de previsualización sin entrar a ventanas complejas:

1. **Activar Modo Dirección:** Tocá el botón **Modo Dirección** en la esquina superior de la previsualización (o a pantalla completa). La vista previa normal permanece protegida contra toques accidentales. Al encender el modo, podés tocar figuras para seleccionarlas y arrastrarlas. Tocar el fondo deselecciona sin mover la cámara.
2. **Añadir, hacer entrar o sacar sin abandonar el escenario:** Usá la tira de personajes que aparece arriba del escenario:
   - Tocá **Añadir** para abrir la biblioteca. Podés buscar por nombre o rol; al elegir una ficha, aparece en un espacio libre del escenario para reducir solapamientos.
   - Tocá el botón de puerta a la derecha de una ficha para retirarla a reserva o hacerla entrar de nuevo con una sola pulsación. La reserva conserva su posición para que vuelva al mismo lugar.
   - Para elegir exactamente por dónde entra alguien que está en reserva, arrastrá su ficha desde la tira hasta el lugar deseado del escenario. La figura aparece semitransparente bajo el dedo antes de confirmar la entrada.
   - Tocá el resto de la ficha para seleccionarla y abrir sus acciones rápidas.
3. **Calibrar apoyo en el suelo y expresiones:** Si una imagen PNG tiene bordes transparentes debajo de los pies, la figura puede parecer que «flota». Seleccioná al personaje, tocá **Más…** y elegí **Calibrar apoyo visual…**. Ajustá el deslizador sobre el fondo cuadriculado para que los pies toquen la línea roja de suelo:
   - **Guardar en esta figura:** Aplica la corrección únicamente a esta instancia en el escenario actual.
   - **Guardar apoyo (Ficha/Biblioteca):** Guarda la calibración en la ficha del personaje para la expresión activa. Al cambiar de gesto (sonrisa, asombro, ira) con márgenes transparentes diferentes, la app aplica automáticamente la calibración correspondiente sin que la figura salte de altura ni cambie de tamaño.
4. **Línea de suelo por escena:** Las escenas con escaleras, puentes o tarimas pueden tener una altura de suelo personalizada. El botón **Guías** muestra la línea de apoyo y los márgenes seguros para diálogos. Con dos o más personajes seleccionados, el botón **Al suelo** nivela a todos en la base de la escena considerando sus apoyos calibrados.
5. **Controles cómodos para celular (uso con una sola mano):** La barra de acciones rápidas se ubica al pie de la pantalla sin tapar a la figura. Ofrece accesos directos de un toque:
   - **Voz:** Activa o desactiva el resplandor de habla del personaje.
   - **Expresión:** Abre el menú de gestos faciales del personaje.
   - **Ocultar / Mostrar:** Conmuta si los jugadores ven o no a la figura en pantalla, conservando su posición exacta.
   - **Más…:** Despliega un panel inferior con cinco secciones:
     - *Presencia:* Enviar a la reserva, hacer entrar a escena o preparar entrada animada.
     - *Encuadre:* Centrar la cámara en este personaje.
     - *Transformación:* Girar en espejo, agrandar/achicar escala (+/-) y calibrar apoyo visual.
     - *Capas y Profundidad:*
       - **Al frente / Al fondo:** Mueve la figura al primer plano o detrás de todo.
       - **Delante de… / Detrás de…:** Abre una lista con las figuras y objetos de la escena (como un mostrador de taberna o una tarima) para intercalar al personaje en el plano exacto sin solapamientos.
       - **Ver capas de escena:** Muestra la lista de orden de profundidad completa para ordenar capas una a una con flechas.
     - *Organización:* Bloquear contra arrastres accidentales, asignar etiqueta privada del DM (ej. *«Guardia puerta»*) y **Duplicar copia** para crear otra instancia numerada.
    - **Duplicar:** Botón directo en la barra inferior y en *Más…*. Crea una copia de la figura activa con una ligera separación para no encimarla. La app numera automáticamente las etiquetas privadas (ej. *«Guardia 1»* y *«Guardia 2»*) y ofrece **Deshacer**.
    - Durante el arrastre con el dedo, la barra se oculta temporalmente. La copia semitransparente de la figura sigue el dedo y muestra sus coordenadas; la Mesa recibe la posición definitiva al soltar.
    - Al comenzar a mover una figura aparece un carril a la derecha con tres destinos. Soltala sobre **Reserva** para sacarla conservando su posición, sobre **Ocultar** para mantenerla en escena sin que los jugadores la vean, o sobre **Quitar** para eliminar únicamente esa aparición. **Quitar** no borra la ficha de la campaña.
    - Después de una entrada, salida, ocultación, duplicación o retirada aparece un aviso temporal con **Deshacer** para revertir rápidamente la acción.
6. **Movimiento en vivo y precisión segura:**
   - **Seguir en Mesa:** Conmutador opcional en la barra superior (en modo En Vivo). Cuando está activo, la pantalla de los jugadores refleja el desplazamiento mientras arrastrás el dedo, limitando los envíos para cuidar la conexión. Al soltar se confirma la posición final. Si está apagado, la Mesa solo actualiza al levantar el dedo.
   - La app ignora temblores menores a 10 píxeles, por lo que tocar para seleccionar no cambia la posición. Al arrastrar conserva décimas de porcentaje para evitar saltos grandes. Con **Seleccionar varios**, el conjunto mantiene exactamente la distancia entre sus integrantes:
   - **Freno en bloque:** Si cualquier figura del grupo alcanza el borde de la pantalla (márgenes seguros `0% a 100%`), todo el conjunto se detiene de forma rígida sin aplastar la formación.
   - **Figuras bloqueadas:** Si una figura tiene el candado activado, queda fija en su lugar y no es arrastrada con el resto.
   - **Cancelación segura:** Si la cámara se mueve durante el arrastre, o si el dedo/mouse sale del área de la pantalla o se interrumpe el gesto, el arrastre se cancela automáticamente sin producir saltos ni publicar movimientos accidentales a la Mesa.
7. **Puntos narrativos sobre el escenario:** Tocá el botón **Puntos** en la barra superior para ver los marcadores guardados (ej. *«Puerta»*, *«Mostrador»*, *«Altar»*) directamente sobre la previsualización. Al tocar un marcador teniendo una figura seleccionada, esta se traslada instantáneamente a esas coordenadas con opción de **Deshacer**. Si no hay nadie seleccionado, enfoca la cámara en ese punto.
8. **Preparar entradas desde reserva:** Cuando un personaje está fuera de escena, seleccioná su ficha, tocá **Más…** y elegí **Preparar entrada…**. Podés elegir su animación (fundido o deslizamiento desde un borde) y verificar que la imagen pública ya esté descargada en la Mesa. Al tocar **Hacer entrar a escena**, aparecerá con animación suave y sin demoras ni recortes.
9. **Encuadres guardados con nombre:** En el menú **Cámara**, podés elegir **Guardar encuadre actual…** para recordar planos como *«Mostrador»* o *«Puerta del sótano»*. Tocarlos mueve la cámara al encuadre guardado sin desplazar a los personajes y suspende el seguimiento automático del hablante hasta que lo reactives.

### Diagnóstico y recuperación de la Mesa

Si sospechás que la pantalla de los jugadores se quedó congelada o desincronizada, tocá la pastilla de estado de conexión en la barra superior para abrir la ventana de **Diagnóstico de Conexión y Sincronización**:

- **Comprobar Mesa:** Envía una consulta no destructiva que no altera la partida. Muestra en pantalla el dispositivo conectado, la resolución exacta, los recursos descargados y el estado del audio.
- **Resincronizar Mesa:** Si la Mesa no refleja la escena actual, esta acción reenvía la instantánea pública completa. Restaura de forma limpia el estado visual **sin repetir efectos sonoros, truenos pasados ni reiniciar los cronómetros de combate**.
- **Copiar Diagnóstico:** Genera un informe técnico completo en el portapapeles con datos de red, latencia y telemetría de pantalla. Está completamente saneado: no incluye notas privadas del director, textos secretos ni contraseñas.

<a id="glosario"></a>

## Palabras que aparecen en la app

| Palabra | Qué significa |
| --- | --- |
| Master, Game Master, DM o director | La persona que dirige la partida. |
| Mesa / Pantalla de Escena | La pantalla que mira el grupo. |
| Campaña | El conjunto de escenas, personajes y contenidos de una aventura. |
| Escena / Escenario | Un lugar o situación que preparás para mostrar. |
| NPC / PNJ | Personaje que normalmente interpreta quien dirige. |
| HP / Puntos de golpe | Los puntos de vida de un personaje o criatura. |
| Iniciativa | El orden de actuación durante el combate. |
| Staging / Preparación / Borrador | Cambios preparados antes de publicarlos. |
| Publicar / Proyectar / Llevar a Mesa | Enviar contenido a la pantalla de jugadores. |
| ACK | Confirmación de recepción; cuando aparezca, comprobá también el resultado en la Mesa. |
| Checkpoint | Punto guardado para recuperar un estado de la sesión. |
| Macro / Momento | Secuencia de acciones preparada para ejecutarse. |
| SFX / Soundboard | Efectos de sonido / panel de botones para reproducirlos. |
| Ducking / Atenuación | Bajar el sonido de fondo para que la voz se entienda mejor. |
| Preset | Configuración guardada para reutilizar. |
| Prop | Objeto de decorado, como una mesa o un cofre. |
| Bioma | Tipo de entorno, como un bosque o una cueva. |
| Handout | Material visual para el grupo, como una carta o un mapa. |
| URL | Enlace a un recurso, como una imagen o una pista de audio. |
| Markdown (.md) | Archivo de texto con formato sencillo para títulos y listas. |
| Preparación (Biblioteca) | Una instancia de sesión con su borrador, notas y estado del mundo. Se guarda automáticamente. |
| Plantilla de sesión | Preparación sanitizada: sin combate activo, HP al máximo y sin condiciones. Sirve para empezar otra sesión similar desde cero. |
| .vpp.json | Archivo portable de exportación de una preparación. Incluye los assets incrustados y funciona sin conexión. |
| Duplicar sesión | Crear una copia con IDs nuevos. Pods excluir el progreso de combate y las condiciones transitorias. |
| Aviso de compatibilidad | Alerta en la cabecera cuando el control del director y la pantalla de la Mesa tienen versiones con protocolos incompatibles o funciones no soportadas. |
| Pila del botón Atrás | Sistema que gestiona el botón Atrás nativo de Android de forma ordenada (cierra primero el teclado, luego menús o modales y por último pide confirmación para salir). |
| Área segura (Safe Area) | Margen automático que evita que la cámara frontal (*notch*) o las barras de navegación de Android tapen botones o textos de la app. |
| .vpbackup | Archivo de respaldo completo autónomo. Empaqueta campañas, escenas, personajes y biblioteca de imágenes locales con validación SHA-256 para transferir o resguardar datos sin cables ni comandos. |
| Deduplicación | Detección automática por código hash que evita almacenar la misma foto varias veces en el dispositivo, ahorrando memoria y almacenamiento. |
| Borrador Recuperado | Ventana de protección que detecta ediciones sin guardar tras un cierre forzado o descarga de batería en Android, permitiendo restaurar el lienzo intacto. |

## Cómo se mantiene este manual

Después de cada walkthrough se revisan los cambios de uso, se corrigen las instrucciones afectadas y se registra qué se comprobó. Consultá el [registro de revisiones](REVISIONES.md) para conocer el alcance de cada revisión. Las instrucciones para quien lo actualice están en [Mantenimiento](MANTENIMIENTO.md).
