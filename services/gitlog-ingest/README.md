# gitlog-ingest

CLI tool for ingesting Git repository history into OrbitDB.

## Installation

```bash
yarn install
yarn build
```

## Usage

```bash
# Basic usage - ingest a local repository
yarn start -- /path/to/repo

# Ingest with a custom database name
yarn start -- --name my-project /path/to/repo

# Ingest a remote repository (clones temporarily)
yarn start -- https://github.com/user/repo.git
```

## CLI Options

| Option | Description |
|--------|-------------|
| `<source>` | Local path or URL to Git repository (required) |
| `-n, --name <name>` | Custom name for the OrbitDB database |

## How It Works

1. **Fetch Git History**: Clones (if URL) or reads the local Git repository.
2. **Generate Database Name**: Uses `<repo-name>-<root-commit-hash>` as a unique identifier.
3. **Check Registry**: Looks up existing database in `.dagit/repos.json`.
4. **Open/Create OrbitDB**: Reopens by address if found, or creates new.
5. **Skip Duplicates**: Only ingests commits not already in the database.
6. **Pin to Remote**: If connected to a Kubo node, pins the database heads.

## Configuration

Copy `.env.template` to `.env` and configure:

```env
# Path to store IPFS/OrbitDB data
IPFS_PATH=./orbitdb-data

# Remote IPFS node multiaddr (optional, for syncing and pinning)
IPFS_MULTIADDR=/ip4/127.0.0.1/tcp/4001/p2p/<YOUR_PEER_ID>
```

## Testing

```bash
# Run all tests
yarn test

# Run specific test
yarn vitest run src/helia-node.test.ts
```

## License

MIT © Tea Association
