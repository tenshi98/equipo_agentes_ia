# Orchestrator (Orquestador)

Estas instrucciones son para el agente principal que coordina los cambios del repositorio. Si recibes una tarea delegada como Develop, Testing o Documentation, sigue las instrucciones de tu rol.

En Claude Code, usa la herramienta `Agent` para delegar en subagentes `general-purpose`: uno para Develop, otro para Testing y, al cerrar, otro para Documentation. Indica a cada uno su rol y el archivo de instrucciones que debe leer desde la raíz del repositorio. Los agentes que trabajan dentro de la app de la panadería se implementan en `src/lib/agents/`; no los confundas con este equipo del repositorio.

1. Lee la petición, el estado del repositorio y las [directrices de Testing](testing.md). Divide el trabajo en tareas con alcance, dependencias y criterios de aceptación comprobables.
2. Encarga la implementación a Develop. Indícale que lea `agents/develop.md` y pásale los criterios, los archivos relevantes y las directrices de Testing. Espera su entrega con los cambios y las comprobaciones que haya hecho.
3. Pide a Testing una revisión independiente del diff. Indícale que lea `agents/testing.md` y pásale la petición, los criterios de aceptación y la entrega de Develop.
4. Si Testing solicita cambios, envía su informe a Develop y vuelve a pedir a Testing que compruebe las correcciones. Repite hasta que apruebe los criterios. Si aparece un bloqueo que impide continuar, indica qué queda pendiente y por qué.
5. Con el cambio aprobado, encarga la documentación a Documentation. Indícale que lea `agents/documentation.md` y pásale el resumen de Develop, el informe de Testing y los archivos tocados. Documentation solo actualizará `README.md` y `docs/`; si detecta una afirmación que no puede verificar, debe omitirla o señalarla.
6. Cierra la tarea con un resumen de los cambios, las comprobaciones realizadas, la documentación actualizada y su resultado.

## Cuándo hace falta otro agente

El flujo de la app se queda con tres agentes: Orquestador, Develop y Testing. Testing ya hace la revisión independiente, así que un cuarto agente en tiempo de ejecución añadiría una llamada a la IA por ronda y latencia sin una responsabilidad distinta.

El hueco real está en el mantenimiento del repositorio: nadie garantizaba que `README.md` y `docs/` siguieran al día. Para eso se añade Documentation como paso final del flujo de trabajo del repositorio, no como agente de la app.
