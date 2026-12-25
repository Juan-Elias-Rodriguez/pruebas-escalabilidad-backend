# Pruebas y Escalabilidad en Backend

Workshop de Coderhouse completado en **2026**. Este repositorio reúne el certificado y los tres ejercicios del curso sobre testing de APIs en Node.js con **Mocha, Chai, SuperTest y Sinon**.

Cada ejercicio tiene una versión original y una `mejorado/`:

- `entregado/` (ejercicios 02 y 03): lo que presenté en la plataforma.
- `primera-version/` (ejercicio 01): la primera versión que preparé, de solo lectura por entrada estándar. La devolución del 79 % se refiere a la entrega de este ejercicio.
- `mejorado/`: la misma solución corregida según la devolución del Ticher. Se hizo después de la entrega, no cambia la nota.

## Contenido

| Carpeta | Qué hay |
|---|---|
| `certificado/` | Certificado del workshop (PDF) |
| `01-tests-unitarios-mocha-chai/` | Tests unitarios con stubs |
| `02-flujo-funcional/` | Flujo registro → login → acción protegida → limpieza |
| `03-api-mocks-stubs/` | Tests de integración HTTP con mocks y stubs |
| [`NOTAS.md`](NOTAS.md) | Notas de estudio: qué hace cada código y para qué sirvió |

## Ejercicios

| # | Ejercicio | Resultado |
|---|---|---|
| 01 | Tests unitarios básicos con Mocha y Chai | 79 % (Bueno) |
| 02 | Testing funcional y validación de flujos completos (opcional) | 96 % |
| 03 | Desarrollo de módulos de testing para una API backend | 94 % (Excelente) |

## Cómo ejecutarlo

Requiere Node.js 18 o superior.

```bash
npm install
npm test            # corre las tres versiones mejoradas (50 tests)
npm run test:01     # un ejercicio por separado: test:01, test:02, test:03
npm run test:02:entregado
```

Los ejercicios 01 y 03 también leen comandos por entrada estándar, que es como los evalúa la plataforma:

```bash
printf '3\nPOST /users {"name":"Juan"}\nGET /users/1\nDELETE /users/1\n' | node 03-api-mocks-stubs/mejorado/solucion.js
```

## Qué corregí después de las devoluciones

**Ejercicio 01 (79 %).** El Ticher señaló que la solución reasignaba una función global, no exportaba las funciones y no incluía una suite Mocha y Chai. La versión mejorada inyecta el multiplicador como parámetro, exporta las funciones y trae 20 tests con Sinon.

**Ejercicio 02 (96 %).** Los ocho tests dependían del orden y de variables compartidas. La versión mejorada crea un usuario propio en cada escenario con helpers pequeños, conserva el flujo encadenado como un escenario completo y suma casos de entrada inválida que verifican que no se crea ningún dato.

**Ejercicio 03 (94 %).** Sumé una prueba HTTP del error 500, un `PUT` sobre un id inexistente, un `POST` con `price` no numérico y un mock de Sinon que verifica la interacción exacta. Quité los hooks `before` y `after` que no hacían nada útil.

## Verificación

Probé que los tests detectan errores rompiendo las APIs a propósito y comprobando que la suite falla:

- Ejercicio 02: devolver la contraseña en el registro, saltear la autenticación, no validar los campos y no cerrar las sesiones al dar de baja hicieron fallar entre 2 y 3 tests cada vez.
- Ejercicio 03: dejar escapar la excepción de la base, no validar el precio y no devolver 404 hicieron fallar entre 1 y 2 tests cada vez.

Después de cada prueba restauré el código original.

## Limitaciones

Las APIs son de práctica: guardan los datos en memoria y no usan una base de datos real. La primera versión del ejercicio 01 usa un multiplicador fijo en 1, por eso su salida difiere de la versión mejorada en el ejemplo de suma.

## Uso de IA

Los ejercicios fueron elaborados con ayuda de Claude (IA) y revisados por el estudiante. Las salidas que se muestran en este repositorio son las de ejecuciones reales.
