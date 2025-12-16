#!/usr/bin/env node
/**
 * @license MIT
 * Copyright (c) 2024 Tea Association
 */
import { config } from 'dagit-config';
import { createOrbitDBContext, loadRegistry, ingest } from 'gitlog-ingest';
import * as http from 'http';

async function serve() {
  console.log('Starting DAGit serve daemon...');

  // Initialize Helia & OrbitDB
  const context = await createOrbitDBContext();
  const { ipfs, orbitdb, stop, remotePinner } = context;

  // Load all registered databases
  let registry = await loadRegistry(config.registry.path);
  let dbNames = Object.keys(registry.repositories);

  console.log(`Found ${dbNames.length} registered database(s) in registry.`);

  const openDatabases: Map<string, any> = new Map();

  // Open all known databases
  // Open all known databases
  async function openAllDatabases() {
    registry = await loadRegistry(config.registry.path);
    const repoNames = Object.keys(registry.repositories);

    for (const repoName of repoNames) {
      const entry = registry.repositories[repoName];
      console.log(`Opening chunks for repo: ${repoName}...`);

      if (entry.databases && Array.isArray(entry.databases)) {
        for (const chunk of entry.databases) {
          if (openDatabases.has(chunk.name)) continue;

          try {
            const db = await orbitdb.open(chunk.address);
            openDatabases.set(chunk.name, { name: chunk.name, db, address: chunk.address, repoName });
            console.log(`  ✓ Opened chunk ${chunk.name}`);
          } catch (err) {
            console.log(`  ✗ Failed to open chunk ${chunk.name}: ${err}`);
          }
        }
      }
    }
  }

  await openAllDatabases();

  console.log(`\n${openDatabases.size} database chunk(s) opened successfully.`);

  // Create HTTP server for API
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // GET / - List repositories and their chunks
    if (req.method === 'GET' && req.url === '/') {
      registry = await loadRegistry(config.registry.path); // Refresh registry
      const repositories = Object.keys(registry.repositories).map(name => {
        return {
          name,
          databases: registry.repositories[name].databases || []
        };
      });

      res.writeHead(200);
      res.end(JSON.stringify({
        status: 'running',
        repositories
      }, null, 2));
      return;
    }

    // GET /info - Get daemon info (addresses)
    if (req.method === 'GET' && req.url === '/info') {
      res.writeHead(200);
      res.end(JSON.stringify({
        peerId: ipfs.libp2p.peerId.toString(),
        multiaddrs: ipfs.libp2p.getMultiaddrs().map(ma => ma.toString())
      }, null, 2));
      return;
    }

    // GET /peers - Get connected peers
    if (req.method === 'GET' && req.url === '/peers') {
      res.writeHead(200);
      res.end(JSON.stringify({
        peers: ipfs.libp2p.getPeers().map(p => p.toString())
      }, null, 2));
      return;
    }

    // GET /db/:name - Get database entries (single chunk)
    if (req.method === 'GET' && req.url?.startsWith('/db/')) {
      const dbName = decodeURIComponent(req.url.slice(4));
      const dbEntry = openDatabases.get(dbName);
      if (dbEntry) {
        const all = await dbEntry.db.all();
        res.writeHead(200);
        res.end(JSON.stringify({ name: dbName, address: dbEntry.address, entries: all }, null, 2));
      } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Database not found' }));
      }
      return;
    }

    // POST /ingest - Ingest a repository
    if (req.method === 'POST' && req.url === '/ingest') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', async () => {
        try {
          const { source, name } = JSON.parse(body);
          if (!source) {
            res.writeHead(400);
            res.end(JSON.stringify({ error: 'Missing "source" in request body' }));
            return;
          }

          console.log(`\n[API] Ingesting: ${source}${name ? ` as ${name}` : ''}`);
          const result = await ingest(source, name, context);

          // Open the newly ingested database chunks if not already open
          if (result.databases) {
            for (const chunk of result.databases) {
              if (!openDatabases.has(chunk.name)) {
                try {
                  const db = await orbitdb.open(chunk.address);
                  openDatabases.set(chunk.name, { name: chunk.name, db, address: chunk.address, repoName: result.repoName });
                  console.log(`  ✓ Opened ${chunk.name}`);
                } catch (err) {
                  console.log(`  ✗ Failed to open ${chunk.name}: ${err}`);
                }
              }
            }
          }

          res.writeHead(200);
          res.end(JSON.stringify({
            success: true,
            message: 'Ingestion complete',
            repoName: result.repoName,
            databases: result.databases
          }));
        } catch (err: any) {
          console.error('[API] Ingest error:', err);
          res.writeHead(500);
          res.end(JSON.stringify({ error: err.message || 'Ingestion failed' }));
        }
      });
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  const httpPort = 8337;
  server.listen(httpPort, () => {
    console.log(`\nHTTP API listening on port ${httpPort}`);
    console.log(`  GET  /          - List databases`);
    console.log(`  GET  /db/:name  - Get database entries`);
    console.log(`  GET  /info      - Get daemon info (address)`);
    console.log(`  GET  /peers     - Get connected peers`);
    console.log(`  POST /ingest    - Ingest repository (body: { "source": "/path", "name": "optional" })`);
  });

  console.log('\nDaemon is running. Press Ctrl+C to stop.\n');

  // Keep the process alive and handle shutdown
  const shutdown = async () => {
    console.log('\nShutting down...');
    server.close();
    for (const [name, { db }] of openDatabases) {
      console.log(`Closing ${name}...`);
      await db.close();
    }
    await stop();
    console.log('Goodbye!');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Keep process running
  await new Promise(() => { }); // Never resolves - daemon mode
}

serve().catch((err) => {
  console.error('Error starting serve daemon:', err);
  process.exit(1);
});
