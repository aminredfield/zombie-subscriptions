/// <reference types="vite/client" />

// Explicit ambient declarations for ?raw imports so tsc can resolve them
// when running outside of Vite (e.g. during the tsconfig.json build check).
// The '?raw' suffix is treated as part of the module specifier by TypeScript
// wildcard module declarations.
declare module '*.csv?raw' {
  const content: string;
  export default content;
}

declare module '*.txt?raw' {
  const content: string;
  export default content;
}
