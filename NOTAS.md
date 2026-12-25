# Notas de estudio: Pruebas y Escalabilidad en Backend

Resumen de cada ejercicio: qué pedía, qué hace el código, qué concepto practiqué y qué aprendí de la devolución. Elaborado con ayuda de Claude (IA) y revisado por el estudiante.

## Herramientas y para qué sirve cada una

| Herramienta | Para qué la usé |
|---|---|
| **Mocha** | Organiza los tests con `describe` e `it` y los hooks `before`, `beforeEach`, `afterEach` y `after`. |
| **Chai** | Aserciones legibles: `expect(res.status).to.equal(201)`. |
| **SuperTest** | Hace peticiones HTTP a la app sin levantar un servidor. |
| **Sinon** | Stubs (reemplazan una función), spies (observan llamadas) y mocks (verifican interacciones). |

## 01 · Tests unitarios básicos con Mocha y Chai (79 %)

**Qué pedía.** Un programa que lee comandos por entrada estándar (`VALIDAR` y `SUMAR`) y una suite que pruebe `isValidNumber`, `calculateSum` y `fetchMultiplier`, con la dependencia stubeada.

**Qué hace el código.** `isValidNumber` acepta enteros positivos. `calculateSum` suma el arreglo y lo multiplica por un valor que le llega de afuera. `procesarComandos` es una función pura que interpreta las líneas de entrada. La suite cubre casos positivos, negativos y límites.

**Qué practiqué.** Aislar una dependencia con un stub y restaurarlo en `afterEach` para que un test no afecte a otro.

**Lo que aprendí.** El Ticher señaló que reasignar `fetchMultiplier` de forma global es una mala práctica y que las funciones no estaban exportadas. En la versión mejorada el multiplicador entra como parámetro, y las funciones se exportan para poder probarlas.

## 02 · Testing funcional de un flujo completo (96 %)

**Qué pedía.** Probar registro, login, una acción protegida y la limpieza de los datos, con SuperTest y Chai, validando los estados intermedios.

**Qué hace el código.** Una API de ejemplo con cinco rutas guarda todo en memoria. Las contraseñas se guardan con hash (scrypt) y nunca se devuelven. El token de sesión se manda en el encabezado `Authorization: Bearer`. La suite recorre el flujo y comprueba cada paso.

**Qué practiqué.**
- Validar el estado intermedio, no solo el final. Si el registro devolviera mal un dato, el fallo aparecería recién en el login, lejos de su causa.
- Limpiar con una baja de usuario y comprobar después que ni el login ni el token viejo funcionan.
- Comprobar que las pruebas detectan errores, rompiendo la API a propósito.

**Lo que aprendí.** Ocho tests encadenados dependen del orden: si uno falla, los siguientes fallan por arrastre. En la versión mejorada cada escenario crea su propio usuario con helpers, y el flujo encadenado queda como un solo escenario.

## 03 · API con mocks y stubs (94 %)

**Qué pedía.** Simular una suite de integración para una API de usuarios y productos, que lee comandos como `POST /users {"name":"Ana"}` y responde `201 Created`, `200 OK`, `404 Not Found` o `400 Bad Request`.

**Qué hace el código.** Un solo archivo con tres partes: la lógica de la API (con una base de datos en memoria inyectable), la lectura por entrada estándar y una suite de Mocha, Chai, SuperTest y Sinon. La lógica está separada de Express, así la misma función sirve para los comandos y para las pruebas HTTP.

**Qué practiqué.**
- Stub de la base de datos para provocar un error y comprobar que la API responde 500 sin caerse.
- Spy para comprobar que un dato inválido nunca llega a guardarse.
- Mock con expectativas: `mock.expects('insert').once().withExactArgs(...)` y `mock.verify()`.

**Lo que aprendí.** Un error de una dependencia hay que probarlo también por la capa HTTP, no solo con la función. Los hooks que no hacen nada útil se quitan. Los casos de borde (un `PUT` a un id inexistente, un precio no numérico) completan los caminos de error.

## Ideas que me llevo

1. Cada test debe ser independiente y limpiar lo que crea.
2. Las dependencias externas se aíslan con stubs, spies y mocks.
3. Un test que nunca falla no prueba nada: hay que romper el código a propósito para comprobarlo.
4. Se validan los estados intermedios y también que los errores no dejen datos guardados.
5. La lógica pura, separada del framework, es más fácil de probar.
