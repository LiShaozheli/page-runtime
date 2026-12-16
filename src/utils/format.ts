import BigNumber from 'bignumber.js';
import { isNumber } from 'lodash-es';

export const formatNumber = (
  value: string | number,
  decimalPlaces?: number,
  config?: BigNumber.Format,
  multiple?: number,
) => {
  let number = isNumber(value) ? value : Number.parseFloat(value);
  if (!number && number !== 0) {
    return value;
  }
  if (multiple) {
    number = new BigNumber(number).multipliedBy(100).toNumber();
  }
  const result = new BigNumber(number).toFormat(decimalPlaces, config);
  // 处理-0.0000的情况为0.0000
  if (Math.abs(Number(result)) === 0) {
    return result.replace('-', '');
  }

  return result;
};
