# Agente banco de preguntas

Ficha de lo que hizo el agente el 29/11/2026 para rellenar `questions` en `src/data/manifest.json`.
- **Instrucciones y decisiones:** [banco-preguntas-instrucciones.md](banco-preguntas-instrucciones.md).
- **Todas las preguntas, con su tramo y la frase que las justifica:** [banco-preguntas-informe.md](banco-preguntas-informe.md).
- **Cómo se usan en la app:** [src/data/README.md](../src/data/README.md).

| Agente | Qué hace | Modelo | Entrada | Salida | Límites |
| --- | --- | --- | --- | --- | --- |
| Banco de preguntas | Escribe 24–30 preguntas por lección, cada una enlazada al tramo que la explica. 8 son clave (el test fijo de la lección) con 3 variantes cada una; el resto es para Repaso | Claude Opus 5.5 en T3 Code. 3 subagentes del mismo modelo escribieron y otros 4 verificaron | El texto de cada tramo (transcripción por frases) y los shorts de cada lección | 390 preguntas en 14 lecciones (`questions`, `schemaVersion` 3) y un informe de revisión | La respuesta tiene que estar en su tramo, y lo demuestra la frase citada. No inventa contenido, no edita el JSON a mano y una persona valida el criterio |

## Qué hizo, paso a paso

1. **Revisión del diseño.** Antes de escribir nada, revisó los documentos y el código. Encontró que, con banco, Lección solo deja completar una lección aprobando el test, y que eso rompía 7 de las 39 pruebas. Andrés decidió mantenerlo y ajustar las pruebas.
2. **Pipeline.** Añadió al pipeline del catálogo:
   - `preguntas/<lección>.yaml`;
   - `pipeline preguntas`, que valida y genera el informe;
   - `--barajar`, que reparte la respuesta correcta sin patrón;
   - las preguntas en el export.
3. **Piloto.** Escribió 1.2 y 3.3 y Andrés lo validó. Con el piloto delante, Andrés pidió:
   - un test **fijo** con las preguntas que de verdad hace falta saber;
   - variantes, para que repetir el test no sirva;
   - un banco más grande para Repaso.

   Se fijaron 8 claves × 3 variantes, aprobar con 6, 24–30 preguntas por lección y ninguna en la 1.1. El piloto se rehízo con ese formato.
4. **Generación.** Tres subagentes, uno por módulo (2, 3 y 4), escribieron las otras 12 lecciones. Siguieron las mismas reglas y usaron el piloto como modelo.
5. **Verificación.** Otros cuatro subagentes, que no habían escrito esas lecciones, comprobaron las 390 preguntas una por una contra el texto de su tramo. Rehicieron cada cuenta, traza y expresión. Lo que encontraron:
   - **Nada inventado.** Ninguna respuesta incorrecta, ninguna pregunta con dos correctas y ninguna traza mal hecha.
   - **Opciones que daban pistas (unas 30):** la correcta era claramente la más larga, o la única con «true» o «false».
   - **Problemas sueltos (unos 10):** variantes casi iguales a otra de su clave, una opción incorrecta que también se podía defender, una frase `s` incompleta y una explicación con un error sobre el PARA.
6. **Repaso final.** El agente midió la pista de longitud en todo el banco. Al principio, la correcta era la opción más larga en el 31 % de las preguntas; al azar sería un 25 %. Corrigió las 30 más marcadas y bajó al 29 %. Añadió un aviso al validador para que no vuelva a pasar. También rehízo 4 variantes de la 3.1 que solo cambiaban los números: ahora piden deducir el dato a partir de la salida.
7. **Export y comprobación.** Exportó en la rama `Catalogo` y la fusionó en `Test-de-la-lección`. Pasan 43 pruebas, también sin red: las 39 de los servicios y 4 nuevas del banco en `tests/data/banco.test.mjs`. Esas 4 comprueban:
   - que cada tramo es de su lección;
   - que hay 4 opciones distintas y una correcta válida;
   - que hay 8 claves con 3 variantes del mismo tramo;
   - que cada lección tiene 24–30 preguntas;
   - que la correcta no cae casi siempre en la misma letra.

## Resultado

| | |
| --- | --- |
| Lecciones con banco | 14 (la 1.1, la presentación, se completa viendo el vídeo) |
| Preguntas | 390: 336 clave (8 × 3 por lección) y 54 solo para Repaso |
| Niveles (taxonomía de Bloom) | 16 de recordar, 129 de entender y 245 de aplicar. Las clave son de entender o aplicar |
| Respuesta correcta en A / B / C / D | 104 / 102 / 93 / 91 |
| Tamaño | `manifest.json` pasa de 112 KB a 330 KB. Va empaquetado en la app, así que no gasta datos en 4G |

## Límites conocidos

- **Diapositivas:** algunas cuentas se ven en la diapositiva y el audio no las lee enteras. En esos casos, el enunciado da los datos necesarios. Una expresión de 2.3.3-b está reconstruida a partir del audio; las dos lecturas posibles dan el mismo resultado.
- **Tramos sin pregunta:** casi siempre son enunciados de ejercicios o trazas parecidas a otras. Están en los avisos del informe.
- **Variantes:** algunas cambian solo los números (por ejemplo, otra traza del mismo bucle). Es intencionado, para que no se pueda memorizar la respuesta, pero son las más parecidas entre sí.
- **Revisión humana:** Andrés revisó el piloto; el resto lo revisaron los subagentes. Conviene que una persona eche un vistazo al informe de las lecciones de la demo.

## Tokens gastados

Medidos en los registros de las sesiones de Claude Code. Todas son Claude Opus 5.5.

| Tipo | Principal | 3 escritores | 4 verificadores | Total |
| --- | ---: | ---: | ---: | ---: |
| Entrada nueva | 186 | 78 | 66 | 330 |
| Escritura en caché | 322.172 | 371.967 | 340.284 | 1.034.423 |
| Lectura de caché | 18.931.445 | 3.729.947 | 2.426.839 | 25.088.231 |
| Salida generada | 152.029 | 162.827 | 51.275 | 366.131 |
| **Total** | **19.405.832** | **4.264.819** | **2.818.464** | **26.489.115** |

- **El agente principal hizo más que preguntas:** la revisión del diseño, el piloto, el pipeline, las pruebas, la documentación y la coordinación. Su lectura de caché es alta porque relee toda la conversación en cada paso.
- **Sin el agente principal**, escribir y verificar las 331 preguntas de 12 lecciones costó unos 7,1 M de tokens: unos 0,6 M por lección. La salida generada fue de unos 214.000 tokens, unos 650 por pregunta.
- **Se paga una vez por lección, no por alumno.** La app solo lee el JSON. El test de la lección y el de repaso no llaman a ninguna IA, así que cuestan **0 € por alumno y mes**.
