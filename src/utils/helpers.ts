export type AnyType = any;

/**
 * Uppercase first char
 * @param val
 * @returns string
 */
export const ucFirst = (val: string): string => {
  return val.charAt(0).toUpperCase() + val.substring(1).toLowerCase();
};

/**
 * Parse to array
 * @param val - any
 * @returns Array
 */
export const toArray = <T extends AnyType = AnyType>(val: any, isAssign: boolean = false): T[] => {
  return Array.isArray(val) ? val : isAssign ? [val] : [];
};

/**
 * Remove properties from object
 * @param source - Source data in object
 * @param keys - Array of keys wants to delete
 * @returns Object
 */
export function omit<T extends Record<string, any>>(source: T, keys: (keyof T)[]) {
  return Object.keys(source).reduce((prev: Record<string, any>, curr) => {
    if (keys.indexOf(curr) === -1) {
      prev[curr] = source[curr];
    }

    return prev;
  }, {}) as T;
}

/**
 * Check if empty string
 * @param val - any
 * @returns true/false
 */
export function isEmptyString(val: any) {
  return typeof val === 'string' ? val.length <= 0 : false;
}

/**
 * Generate random string
 * @param length - Length of id to generate
 * @returns string
 */
export function generateRandomString(length: number) {
  const uppercaseAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercaseAlphabet = 'abcdefghijklmnopqrstuvwxyz';
  const numeric = '0123456789';
  const symbol = '!@#$%^&*(){}?';

  let result = '';

  const getRandomChar = (chars: string) => chars.charAt(Math.floor(Math.random() * chars.length));

  for (let i = 0; i < length; i++) {
    if (i === 0) {
      result += getRandomChar(uppercaseAlphabet);
    } else if (i % 2 === 0) {
      result += getRandomChar(symbol);
    } else if (i % 3 === 0) {
      result += getRandomChar(numeric);
    } else {
      result += getRandomChar(lowercaseAlphabet);
    }
  }

  return result;
}

/**
 * Create url parameters
 * https://stackoverflow.com/questions/56173848/want-to-convert-a-nested-object-to-query-parameter-for-attaching-to-url
 * @param {object} data Data to create url query
 * @returns String
 */
export function createUrlParams(data: Record<string, any>): string {
  const replaceKey = (str: string) => (str === '__proto__' || str === 'constructor' ? '_proto' : str);
  const getPairs = (obj: Record<string, any>, keys: any[] = []) => {
    return Object.entries(obj).reduce((pairs: any[], [key, value]: any[]) => {
      if (typeof value === 'object') {
        pairs.push(...getPairs(value, [...keys, replaceKey(key)]));
      } else {
        pairs.push([[...keys, replaceKey(key)], value]);
      }
      return pairs;
    }, []);
  };

  const mapped = getPairs(data).map(([[key, ...keysRest], value]: any[]) => {
    return `${replaceKey(key)}${keysRest.map((k: string) => `[${replaceKey(k)}]`).join('')}=${value ?? ''}`;
  });

  return mapped.filter((v) => v.split('=')[1] !== '').join('&');
}

/**
 * IDR Formatter
 * @param value - amount
 * @returns Formatted currency for IDR, ex: IDR 2,000
 */
export function IDRFormatter(
  value: number,
  options = {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }
): string {
  if (typeof value !== 'number' || isNaN(value)) return 'IDR 0';

  // Convert to fixed 2 decimal places and replace "." with ","
  return (
    'IDR ' +
    value
      .toLocaleString('id-ID', {
        minimumFractionDigits: options.minimumFractionDigits,
        maximumFractionDigits: options.maximumFractionDigits
      })
      .replace(/\./g, '_') // Temporarily replace dots
      .replace(/,/g, '.') // Replace commas with dots
      .replace(/_/g, ',') // Replace temporary underscores with commas
  );
}

/**
 * Parse string to number
 * @param val - string of number, ex: "21.666.252.145,00"
 * @returns number
 */
export function parseToNumber(val: string): number {
  return parseInt(String(val).replace(/,.*$/, '').replaceAll('.', ''));
}
