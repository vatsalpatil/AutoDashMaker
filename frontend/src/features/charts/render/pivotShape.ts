/** Makes a saved pivot readable when its query doesn't have the long "row, column, value" shape a pivot needs. */
import type { ChartSpec, QueryResult } from '../../../lib/types';

const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)(uary|ruary|ch|il|e|y|ust|tember|ober|ember)?$/i;
const YEAR = /^(year|yr)$/i;
/** A rate or average: adding these up is meaningless. */
export const RATE = /(^|_)(avg|average|mean|rate|ratio|pct|percent|margin|share)(_|$)|%/i;

/** 'table' when the result is already a cross-tab (a column per month); otherwise the spec, with a year column moved to the pivot's columns. */
export function pivotShape(spec: ChartSpec, result: QueryResult): 'table' | ChartSpec {
  if (result.columns.filter((c) => MONTH.test(c)).length >= 2) return 'table';
  const { x, y, color } = spec.encoding;
  const year = result.columns.find((c) => c !== x && YEAR.test(c));
  if (!year || (color && color !== year)) return spec;
  const value = y && y !== year ? y : result.columns.find((c) => c !== x && c !== year);
  return value ? { ...spec, encoding: { ...spec.encoding, y: value, color: year } } : 'table';
}
