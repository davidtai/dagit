declare module '@orbitdb/core' {
  export class OrbitDB {
    static create(options: any): Promise<OrbitDB>;
    open(address: string, options?: any): Promise<any>;
    stop(): Promise<void>;
    identity: any;
    ipfs: any;
  }
  export function createOrbitDB(options: any): Promise<OrbitDB>;
  export function useAccessController(controller: any): void;
  export function useDatabaseType(type: any): void;
}
