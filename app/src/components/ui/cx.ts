import { clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const mergeClasses = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: ['ui', 'metadata', 'badge', 'app-title'] }] } },
});

export function cx(...values: Array<string | false | null | undefined>): string {
  return mergeClasses(clsx(values));
}
