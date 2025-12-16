# DAGit

A Git DAG (Directed Acyclic Graph) visualization tool using IPFS/OrbitDB as a decentralized backend.

## Overview

DAGit ingests Git repository history into OrbitDB, a decentralized database built on IPFS. This enables:

- **Decentralized storage**: Git history is stored on IPFS and can be replicated across nodes.
- **Persistent pinning**: Data is pinned to remote Kubo nodes for durability.
- **Incremental ingestion**: Only new commits are added on subsequent runs.
- **Visual Exploration**: A web-based visualizer to explore the Git graph.

## Project Structure

```
dagit/
├── services/
│   ├── dagit-server/    # Daemon and CLI tool
│   └── gitlog-ingest/   # Core logic for ingesting Git history
└── apps/
    └── dagit-visualizer/ # React-based web visualization
```

## Getting Started

### Prerequisites

- Node.js 18+
- Yarn
- (Optional) Kubo IPFS node for remote pinning

### Installation

```bash
yarn install
yarn build
```

## Usage

### 1. Running the Daemon

The daemon provides an API and manages the IPFS/OrbitDB connection.

```bash
# Start the daemon
yarn daemon
```

The daemon runs on port `8337` (HTTP) and uses ports `4337` (TCP) / `4338` (WS) for Libp2p/IPFS.

### 2. Ingesting a Repository

You can ingest repositories using the CLI while the daemon is running.

```bash
# Ingest local repo
npx dagit ingest /path/to/repo

# Ingest with a custom name
npx dagit ingest /path/to/repo --name my-project
```

### 3. Running the Visualization Webapp

Launch the web interface to explore your ingested repositories.

```bash
yarn dagit:web
```

Open your browser to the URL provided by Vite (usually `http://localhost:5173`).

## CLI Reference

The `dagit` CLI allows you to interact with the running daemon.

| Command | Description |
|---------|-------------|
| `npx dagit daemon` | Start the daemon server |
| `npx dagit ingest <source>` | Ingest a repository via the daemon |
| `npx dagit address` | Show the daemon's PeerID and listening addresses |
| `npx dagit peers` | List connected IPFS peers |
| `npx dagit db` | List all available databases |
| `npx dagit db <name>` | detailed entries for a specific database |

### CLI Options

- `ingest`:
    - `-n, --name <name>`: Specify a custom name for the database.
- `daemon`:
    - `-t, --tcp <port>`: TCP port to listen on (default: 4337).
    - `-w, --ws <port>`: WebSocket port to listen on (default: 4338).

## Configuration

### Environment Variables

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

The application loads configuration from this root `.env` file. See `.env.example` for a documented list of all available variables.

## detailed Documentation

- [services/dagit-server](services/dagit-server/README.md)
- [services/gitlog-ingest](services/gitlog-ingest/README.md)
- [apps/dagit-visualizer](apps/dagit-visualizer/README.md)

## License

MIT © Tea Association
