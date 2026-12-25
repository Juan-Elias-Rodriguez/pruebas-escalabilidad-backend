// =====================================================================
// 1. MÓDULO: lógica pura y exportable (sin entrada/salida)
// =====================================================================
const utils = {
  // Devuelve true solo si el input es un entero positivo.
  // Acepta un número (10) o un texto con dígitos ("10").
  isValidNumber(input) {
    if (typeof input === 'number') {
      return Number.isInteger(input) && input > 0;
    }
    if (typeof input === 'string') {
      const texto = input.trim();
      return /^\d+$/.test(texto) && /[1-9]/.test(texto);
    }
    return false;
  },

  // Dependencia externa: en producción devuelve 1; los tests la stubean.
  fetchMultiplier() {
    return 1;
  },

  // Suma los números y multiplica el total por el multiplicador.
  // Por defecto usa utils.fetchMultiplier(), que se busca en cada llamada,
  // así un stub de Sinon la reemplaza sin tocar el código de producción.
  calculateSum(arr, getMultiplier = () => utils.fetchMultiplier()) {
    if (!Array.isArray(arr)) {
      throw new TypeError('El argumento debe ser un arreglo');
    }
    if (!arr.every((n) => typeof n === 'number' && Number.isFinite(n))) {
      throw new TypeError('Todos los elementos deben ser números');
    }
    const total = arr.reduce((acc, n) => acc + n, 0);
    return total * getMultiplier();
  },
};

if (typeof module !== 'undefined') {
  module.exports = utils;
}

// =====================================================================
// 2. ENTRADA/SALIDA: procesa los comandos y devuelve las líneas de salida.
//    Es una función pura: no lee stdin ni imprime, por eso se puede testear.
//    En la ejecución por stdin no hay Mocha ni Sinon, así que se inyecta un
//    multiplicador fijo SOLO para esa llamada, sin modificar nada global.
// =====================================================================
function procesarComandos(texto, getMultiplier) {
  const lines = texto.trim().split('\n').map((l) => l.trim());
  const T = parseInt(lines[0]);
  const salida = [];

  for (let i = 1; i <= T; i++) {
    const parts = lines[i].split(' ');
    const cmd = parts[0];

    if (cmd === 'VALIDAR') {
      salida.push(String(utils.isValidNumber(parts[1])));
    } else if (cmd === 'SUMAR') {
      const n = parseInt(parts[1]);
      const nums = parts.slice(2, 2 + n).map(Number);
      salida.push(String(utils.calculateSum(nums, getMultiplier)));
    }
  }
  return salida;
}

const bajoMocha = typeof describe === 'function';

if (!bajoMocha) {
  // Ejecución normal (plataforma): leer stdin e imprimir resultados.
  process.stdin.setEncoding('utf-8');
  let inputData = '';
  process.stdin.on('data', (chunk) => {
    inputData += chunk;
  });
  process.stdin.on('end', () => {
    // Multiplicador 2, como en el ejemplo del enunciado ((1+2+3)*2 = 12).
    procesarComandos(inputData, () => 2).forEach((linea) => console.log(linea));
  });
}

// =====================================================================
// 3. TESTS con Mocha y Chai (se ejecutan con: npx mocha solucion.js)
//    Solo corren bajo Mocha; con node normal este bloque se omite.
// =====================================================================
if (bajoMocha) {
  const { expect, assert } = require('chai');
  const sinon = require('sinon');

  describe('isValidNumber', () => {
    describe('casos positivos', () => {
      it('acepta un entero positivo como texto', () => {
        expect(utils.isValidNumber('10'), 'debería aceptar "10"').to.be.true;
      });

      it('acepta un entero positivo como número', () => {
        expect(utils.isValidNumber(5)).to.be.true;
      });

      it('acepta el límite inferior: 1', () => {
        assert.isTrue(utils.isValidNumber('1'), 'el 1 es el menor entero positivo');
      });
    });

    describe('casos negativos y límites', () => {
      it('rechaza el cero', () => {
        expect(utils.isValidNumber('0'), 'el 0 no es positivo').to.be.false;
        expect(utils.isValidNumber(0)).to.be.false;
      });

      it('rechaza enteros negativos', () => {
        expect(utils.isValidNumber('-5')).to.be.false;
        expect(utils.isValidNumber(-5)).to.be.false;
      });

      it('rechaza decimales', () => {
        expect(utils.isValidNumber('3.5')).to.be.false;
        expect(utils.isValidNumber(3.5)).to.be.false;
      });

      it('rechaza texto no numérico', () => {
        expect(utils.isValidNumber('abc')).to.be.false;
        expect(utils.isValidNumber('12abc')).to.be.false;
      });

      it('rechaza vacío, undefined, null, NaN y arreglos', () => {
        expect(utils.isValidNumber('')).to.be.false;
        expect(utils.isValidNumber(undefined)).to.be.false;
        expect(utils.isValidNumber(null)).to.be.false;
        expect(utils.isValidNumber(NaN)).to.be.false;
        expect(utils.isValidNumber([1])).to.be.false;
      });
    });
  });

  describe('calculateSum con fetchMultiplier stubeado', () => {
    let stub;

    beforeEach(() => {
      stub = sinon.stub(utils, 'fetchMultiplier');
    });

    afterEach(() => {
      // Restaura la función original después de CADA test.
      stub.restore();
    });

    it('multiplica la suma por el valor del stub (2)', () => {
      stub.returns(2);
      expect(utils.calculateSum([1, 2, 3])).to.equal(12);
    });

    it('usa el multiplicador que devuelve el stub (3)', () => {
      stub.returns(3);
      assert.equal(utils.calculateSum([10, 20]), 90);
    });

    it('con multiplicador 1 devuelve la suma simple', () => {
      stub.returns(1);
      expect(utils.calculateSum([4, 6])).to.equal(10);
    });

    it('llama a fetchMultiplier exactamente una vez', () => {
      stub.returns(2);
      utils.calculateSum([1, 2, 3]);
      expect(stub.calledOnce, 'fetchMultiplier debería llamarse una vez').to.be.true;
    });

    it('un arreglo vacío da 0', () => {
      stub.returns(5);
      expect(utils.calculateSum([])).to.equal(0);
    });

    it('admite valores negativos en el arreglo', () => {
      stub.returns(2);
      expect(utils.calculateSum([-1, 5])).to.equal(8);
    });

    it('lanza TypeError si el argumento no es un arreglo', () => {
      stub.returns(2);
      expect(() => utils.calculateSum('123')).to.throw(TypeError, 'arreglo');
      assert.throws(() => utils.calculateSum(null), TypeError, 'arreglo');
    });

    it('lanza TypeError si algún elemento no es un número', () => {
      stub.returns(2);
      expect(() => utils.calculateSum([1, 'a', 3])).to.throw(TypeError, 'números');
    });
  });

  describe('aislamiento del stub', () => {
    it('tras restaurar el stub, fetchMultiplier vuelve a devolver 1', () => {
      expect(utils.fetchMultiplier()).to.equal(1);
      expect(utils.calculateSum([1, 2, 3])).to.equal(6);
    });
  });

  describe('procesarComandos (integración de las funciones con la capa de comandos)', () => {
    it('reproduce el ejemplo del enunciado con multiplicador 2', () => {
      const entrada = '3\nVALIDAR 10\nVALIDAR -5\nSUMAR 3 1 2 3\n';
      expect(procesarComandos(entrada, () => 2)).to.deep.equal(['true', 'false', '12']);
    });

    it('sin multiplicador inyectado usa el de utils (stubeable)', () => {
      const stub = sinon.stub(utils, 'fetchMultiplier').returns(10);
      try {
        expect(procesarComandos('1\nSUMAR 2 1 2\n')).to.deep.equal(['30']);
      } finally {
        stub.restore();
      }
    });

    it('tolera saltos de línea de Windows (CRLF)', () => {
      expect(procesarComandos('2\r\nVALIDAR 7\r\nVALIDAR x\r\n', () => 1)).to.deep.equal([
        'true',
        'false',
      ]);
    });
  });
}
