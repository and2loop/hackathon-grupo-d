# Certificados

Crea `createHttpCertificates(send)` con el transporte de la sesión. Pásalo a Perfil como `certificates`. Todas las llamadas reciben primero el `studentId` activo. La API obtiene el titular del token.

| Llamada | Devuelve |
| --- | --- |
| `listIssuedCertificates(studentId)` | Lista de `{ id, studentId, title, issuedAt }`. El adaptador añade el ID de la sesión para que Perfil filtre la lista y convierte la fecha UTC a `AAAA-MM-DD`. |
| `getCertificate(studentId, id)` | Detalle propio con `id, courseId, edition, issuer, holderName, title, completedAt, issuedAt, code, publicKey, status`. Las dos fechas son ISO UTC. `completedAt` admite `null` si falta la fecha histórica. El estado es `vigente` o `revocado`. |
| `obtainCertificate(studentId, courseId)` | `{ status: 'issued', created, certificate }` al emitir o recuperar uno existente. Si faltan pruebas devuelve `{ status: 'pending', enrolled, pendingLessons }`. Cada lección trae `id, title, reason` con `confirmation` o `passed_test`. |

| Código (`CertificatesError.code`) | Cuándo ocurre |
| --- | --- |
| `CERTIFICATE_NAME_REQUIRED` | 480 debe acreditar el nombre y los apellidos de la cuenta antes de emitir. |
| `CERTIFICATES_UNAVAILABLE` | La API carece de la ruta o del servicio. Perfil muestra el estado `unavailable`. |
| `CERTIFICATE_NOT_AVAILABLE` | El detalle solicitado carece de una credencial de esta cuenta. |
| `CERTIFICATES_ERROR` | Falló el transporte o la respuesta es inesperada. |
| `UNAUTHORIZED` | Hay que volver a entrar con la cuenta. |

La lista de Perfil muestra título y día de emisión. El detalle muestra nombre y apellidos, curso, fecha de finalización y código. «Compartir código» reúne `code` y `publicKey` separados por un punto. 480 Academy guarda el registro y gestiona las correcciones y la conservación. Mientras el titular esté vinculado, el administrador autorizado de su empresa puede consultar emisor, titular, curso, ambas fechas y estado tras validar la firma con el código. La clave privada se custodia en SQLite y el titular recibe la pública. Coste de inferencia de 0 €.

```bash
node --import ./tests/cursos/catalog-loader.mjs --test tests/certificados/*.test.mjs
```

El contrato del registro y del verificador, la herramienta de 480 y el recorrido de aceptación están en el [README de la API](../../api/README.md#certificados-de-curso-y-verificación-empresarial).
