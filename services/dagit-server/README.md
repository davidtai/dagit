# dagit-server

DAGit CLI and daemon server for Git DAG visualization using IPFS/OrbitDB.

## Installation

From the monorepo root:
```bash
yarn install
yarn build
```

## Usage

### Start the Daemon
```bash
# From monorepo root
npx dagit daemon

# Or using yarn
yarn dagit daemon
```

### Ingest a Repository
```bash
# Ingest a local repo
npx dagit ingest /path/to/repo

# With custom name
npx dagit ingest /path/to/repo --name my-project

# Ingest a remote repo
npx dagit ingest https://github.com/user/repo.git
```

### List Databases
```bash
npx dagit db
```

### View Database Entries
```bash
npx dagit db <name>
```

## API Endpoints

The daemon exposes an HTTP API on port 8337:

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | List all databases |
| GET | `/db/:name` | Get database entries |
| POST | `/ingest` | Ingest a repository |

### POST /ingest Body
```json
{
  "source": "/path/to/repo",
  "name": "optional-name"
}
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DAGIT_API_URL` | `http://localhost:8337` | API URL for CLI |
| `DAGIT_TCP_PORT` | `4337` | Libp2p TCP port |
| `DAGIT_WS_PORT` | `4338` | Libp2p WebSocket port |

## License

MIT © Tea Association
