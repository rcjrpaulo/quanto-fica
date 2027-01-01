// Turns the result of the calculation modules into HTML. It runs the same way in the build (static pages)
// and in the browser (live result), so what Google reads is the same as what the person sees.
// This file only gathers them: each subject lives in src/ui/render/.
export * from './render/parts.js';
export * from './render/taxes.js';
export * from './render/salary.js';
export * from './render/termination.js';
export * from './render/work-hours.js';
export * from './render/pj.js';
export * from './render/finance.js';
