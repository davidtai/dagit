# Dagit Visualizer

The web-based frontend for [DAGit](../../README.md), built with React, Vite, and tailwind.

## Overview

This application visualizes the Git DAG (Directed Acyclic Graph) stored in OrbitDB/IPFS. It connects to the `dagit-daemon` to fetch data and listen for updates.

## Getting Started

### Prerequisites

- Node.js 18+
- Yarn
- `dagit-daemon` running (see [Root README](../../README.md))

### Installation

```bash
yarn install
```

### Environment Setup

Ensure you have a `.env` file in the project root (copied from `.env.example`).
The application is configured to automatically load variables from this root `.env` file (including `IPFS_MULTIADDR`).
You do **not** need to manually `source .env` for standard development, but if you are running custom scripts or debugging shell sessions, you can run:

```bash
source ../../.env
```

### Development

Start the development server:

```bash
yarn dev
```

The app will be available at `http://localhost:5173`.

### Building

To build for production:

```bash
yarn build
```

## Features

- **Interactive Graph**: Visualize commits and their relationships.
- **Real-time Updates**: Listens to OrbitDB replication events.
- **Search**: Filter commits by hash, author, or message.
