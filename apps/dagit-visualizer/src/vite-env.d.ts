/// <reference types="vite/client" />

declare module '@orbitdb/core' {
  export const createOrbitDB: any;
  export type OrbitDB = any; // We can use 'any' if types are missing, or try to be more specific if we cared.
}
