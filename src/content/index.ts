/** Loads every content file. Each file registers what it holds when it is imported. */
const files = import.meta.glob(['./**/*.ts', '!./**/*.test.ts', '!./index.ts'], { eager: true });
export const contentFiles = Object.keys(files);
