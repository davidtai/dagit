import 'dotenv/config';

export const config = {
  ipfs: {
    multiaddr: process.env.IPFS_MULTIADDR || '',
    basePath: process.env.IPFS_PATH || './orbitdb-data'
  }
};
