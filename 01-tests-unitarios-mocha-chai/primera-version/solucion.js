process.stdin.setEncoding('utf-8');

let inputData = '';
process.stdin.on('data', chunk => {
  inputData += chunk;
});

process.stdin.on('end', () => {
  const lines = inputData.trim().split('\n');
  const T = parseInt(lines[0]);

  // Funciones a implementar
  function isValidNumber(input) {
    // Es válido solo si es texto con un número decimal: entero o con punto,
    // con signo opcional. Se rechazan vacío, espacios, letras, notación
    // científica, hexadecimal y valores como Infinity o NaN.
    if (typeof input !== 'string') return false;
    return /^[+-]?\d+(\.\d+)?$/.test(input.trim());
  }

  function fetchMultiplier() {
    // Función dependiente que se stubeará en tests
    return 1;
  }

  function calculateSum(arr) {
    // Suma los elementos y multiplica el total por el valor de fetchMultiplier()
    if (!Array.isArray(arr)) return 0;
    const total = arr.reduce((acc, n) => acc + n, 0);
    return total * fetchMultiplier();
  }

  for (let i = 1; i <= T; i++) {
    const parts = lines[i].split(' ');
    const cmd = parts[0];

    if (cmd === 'VALIDAR') {
      const val = parts[1];
      console.log(isValidNumber(val));
    } else if (cmd === 'SUMAR') {
      const n = parseInt(parts[1]);
      const nums = parts.slice(2, 2 + n).map(Number);
      console.log(calculateSum(nums));
    }
  }
});
