# DAGit

A Git DAG (Directed Acyclic Graph) visualization tool using IPFS/OrbitDB as a decentralized backend.

## Overview

DAGit ingests Git repository history into OrbitDB, a decentralized database built on IPFS. This enables:

- **Decentralized storage**: Git history is stored on IPFS and can be replicated across nodes.
- **Persistent pinning**: Data is pinned to remote Kubo nodes for durability.
- **Incremental ingestion**: Only new commits are added on subsequent runs.

## Project Structure

```
dagit/
├── services/
│   └── gitlog-ingest/   # CLI tool for ingesting Git history
└── apps/                # Future: visualization apps
```

## Getting Started

### Prerequisites

- Node.js 18+
- Yarn
- (Optional) Kubo IPFS node for remote pinning

### Installation

```bash
yarn install
```

### Ingesting a Repository

```bash
cd services/gitlog-ingest
yarn start -- /path/to/repo
```

Or with a custom database name:

```bash
yarn start -- --name my-repo /path/to/repo
```

See [services/gitlog-ingest/README.md](services/gitlog-ingest/README.md) for detailed CLI documentation.

## Configuration

Create a `.env` file in `services/gitlog-ingest/`:

```env
# Path to store IPFS/OrbitDB data
IPFS_PATH=./orbitdb-data

# Remote IPFS node multiaddr for dialing and pinning
IPFS_MULTIADDR=/ip4/127.0.0.1/tcp/4001/p2p/<PEER_ID>
```

## License

MIT © Tea Association
