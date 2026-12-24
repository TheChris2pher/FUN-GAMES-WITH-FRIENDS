// Two clients join one room and see each other's presence.
process.env.PORT = 39123;
require('./server.js');
const WebSocket = require('ws');
const url = 'ws://localhost:39123/?room=ls-test';
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await wait(200);
  const a = new WebSocket(url), got = [];
  a.on('message', d => got.push(JSON.parse(d)));
  await new Promise(r => a.on('open', r));
  a.send(JSON.stringify({ t: 'p', p: { n: 'Asha' } }));
  await wait(100);
  const b = new WebSocket(url), gotB = [];
  b.on('message', d => gotB.push(JSON.parse(d)));
  await new Promise(r => b.on('open', r));
  await wait(150);
  b.send(JSON.stringify({ t: 'p', p: { n: 'Bikash', p: [1, 2, 0] } }));
  await wait(150);
  const hello = gotB.find(m => m.t === 'hello');
  if (!hello || hello.peers.length !== 1 || hello.peers[0][1].n !== 'Asha') throw new Error('B did not see A');
  if (!got.some(m => m.t === 'p' && m.p.n === 'Bikash')) throw new Error('A did not hear B');
  b.close(); await wait(150);
  if (!got.some(m => m.t === 'bye')) throw new Error('A did not hear B leave');
  console.log('ok: join, presence and leave work');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
