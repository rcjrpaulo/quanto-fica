// Public names of the calculator links, such as /rescisao/?salario=3000&tipo=acordo. Links already shared and the
// pages of the site use them, so the `param` of a field or option is never renamed or translated. Inside the code,
// fields and options go by their internal name (`name` and `value`); the conversion between the two lives here.

/** Parameter with the year of the table, present in every calculator that uses one. */
export const YEAR_PARAM = 'ano';

/** Public value of a select option; when it is the same as the internal one, the option does not declare it. */
export const optionParam = option => option.param ?? option.value;

/** From the public value (address, form) to the internal one. An unknown option becomes undefined. */
export function fromParam(field, raw) {
  if (field.type !== 'select' || (typeof raw !== 'string' && typeof raw !== 'number')) return raw;
  const text = String(raw).trim();
  const option = (field.options || []).find(o => optionParam(o) === text);
  return option && option.value;
}

/** From the internal value to the public one. */
export function toParam(field, value) {
  const option = field.type === 'select' ? field.options.find(o => o.value === value) : undefined;
  return option ? optionParam(option) : value;
}
