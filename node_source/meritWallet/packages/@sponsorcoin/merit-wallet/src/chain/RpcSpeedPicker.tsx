// File: src/chain/RpcSpeedPicker.tsx
//
// 2026-12-06 (owner: a throttle in Config): how fast the wallet may ask a server. One small dropdown per server, shown in the network details (the row "Request speed"). Careful, Normal or Fast; the choice is kept per server and every tab of the wallet follows it (see rpcGate.ts).
// With the network's own RPC address (only its host is used) the row is for that server; without one it lists the servers the wallet has been asking so far.
'use client';

import { formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import { RPC_SPEEDS, rpcGateHosts, rpcHostOf, rpcSpeedFor, setRpcSpeed, type RpcSpeed } from './rpcGate';

function OneServer({ host, label }: { host: string; label: boolean }) {
  const [speed, setSpeed] = useState<RpcSpeed>(() => rpcSpeedFor(host));
  return (
    <label>
      {label ? <span>{host} </span> : null}
      <select id={'MERIT_RPC_SPEED_' + host.replace(/[^A-Za-z0-9]/g, '_')} style={formKitStyle.input} value={speed} onChange={(e) => { const next = e.target.value as RpcSpeed; setSpeed(next); setRpcSpeed(host, next); }}>
        {(Object.keys(RPC_SPEEDS) as RpcSpeed[]).map((level) => <option key={level} value={level}>{RPC_SPEEDS[level].label}</option>)}
      </select>
    </label>
  );
}

export default function RpcSpeedPicker({ rpcUrl }: { rpcUrl?: string }) {
  const own = rpcUrl ? rpcHostOf(rpcUrl) : '';
  const hosts = own ? [own] : rpcGateHosts();
  if (!hosts.length) return <span>Not used yet</span>;
  return <>{hosts.map((host) => <OneServer key={host} host={host} label={hosts.length > 1} />)}</>;
}
