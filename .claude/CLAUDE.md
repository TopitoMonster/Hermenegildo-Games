# Hermenegildo Games

Lee `README.md` antes de cambiar un juego: dice qué líneas y archivos hay que conservar.

## Forma de trabajar

- En cualquier tarea de código, usa la skill `ponytail` (nivel full): el cambio más pequeño que resuelve todo.
- Para lo demás (depurar, rendimiento, interfaz, seguridad, revisar), usa la skill de Agent Skills que encaje. No hace falta recorrer todas las fases ni escribir una especificación para un cambio pequeño.
- Si dos skills chocan, manda `ponytail`. Lo que pida Singed y las instrucciones del proyecto mandan sobre cualquier skill.
- Singed no es técnico: no le hagas las entrevistas de las skills. Elige lo razonable, dilo en una línea y pregunta solo lo que cambie el resultado.
- No simplifiques ni borres arreglos de rendimiento o de iPhone (como `sin-zoom.js`) por parecer sobrantes.
- No añadas dependencias, compilación ni archivos de proceso (specs, ADR, `CONSTRAINTS.md`) a la web sin que se pidan.

## De dónde salen las skills

Copias revisadas de proyectos con licencia MIT (`.claude/licencias/`), solo texto y tres scripts que no se ejecutan solos. No se actualizan solas: revisa los cambios antes de copiar una versión nueva.

- Ponytail 5.4.0, https://github.com/DietrichGebert/ponytail, commit c01848810e99. Sin sus hooks, su panel, `ponytail-gain`, `ponytail-help` ni `ponytail-task-to-pr`.
- Agent Skills 0.6.22, https://github.com/addyosmani/agent-skills, commit abeb209c43eb. Sin sus hooks, sus comandos ni `browser-testing-with-devtools`, que pide un servidor que aquí no hay.

`.claude` está en `.assetsignore`, así que no se publica en la web.
