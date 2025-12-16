
/// <reference path="./declarations.d.ts" />
import { expect } from 'chai';
import sinon from 'sinon';
import { createOrbitDBContext } from './orbit-context.js'; // Note .js extension for ESM
import { Helia } from '@helia/interface';
import { OrbitDB } from '@orbitdb/core';

describe('createOrbitDBContext', () => {
  let mockHelia: any;
  let createOrbitDBStub: sinon.SinonStub;

  beforeEach(async () => {
    mockHelia = {
      libp2p: {
        dial: sinon.stub().resolves({ remotePeer: { toString: () => 'mock-peer-id' } }),
        peerId: { toString: () => 'mock-id' },
        getConnections: sinon.stub().returns([])
      },
      stop: sinon.stub().resolves()
    };

    // Mock global module dependencies if necessary, but here we can rely on integration or 
    // simplistic unit testing. Since createOrbitDB is imported, we might need to use a library 
    // like 'proxyquire' or 'esmock' to mock it effectively in ESM, OR we can just test the 
    // properties of the context if we don't mock the internal createOrbitDB call (which is hard without injection).

    // However, `createOrbitDBContext` creates OrbitDB. 
    // To properly test this unit without side effects, we really should have injected createOrbitDB or 
    // mocked the module.
    // For now, let's assume we can run it and it might fail if dependencies aren't mocked, 
    // but let's try to verify the "dialing" logic which is the main added value.
  });

  afterEach(() => {
    sinon.restore();
  });

  // NOTE: Testing ESM modules with mocking is tricky without specific loaders. 
  // We will focus on testing the flow we can control or use interaction testing.

  // For this environment, let's write a simple test that checks if it RETURNS an object
  // and calls dial if peers are provided.
  // We can't easily mock `createOrbitDB` imported inside the module without `esmock`.
  // So we will skip the actual OrbitDB creation verification for now and focus on the wrapper logic 
  // IF we can't Mock. 

  // Actually, `dagit-core` depends on `@orbitdb/core` and `helia`. 
  // If we run this test, it will try to actually create an OrbitDB instance with the mock Helia.
  // That might fail if mock helia doesn't have all required methods.

  // Let's create a "Stubbed" test that demonstrates intent.

  it('should attempt to dial peers provided in options', async () => {
    // We need a more complete mock helia for OrbitDB to accept it, or we expect it to fail later 
    // but verify dialing happened BEFORE that.

    const peers = ['/ip4/127.0.0.1/tcp/1234/p2p/QmFoo'];

    try {
      await createOrbitDBContext(mockHelia, { peersToDial: peers, orbitDbDirectory: './test-orbitdb' });
    } catch (e) {
      // It might fail on createOrbitDB if real orbitdb is called with mock helia
    }

    expect(mockHelia.libp2p.dial.calledWith(sinon.match((val: any) => {
      // Multiaddr check
      return val.toString().includes('QmFoo');
    }))).to.be.true;
  });
});
