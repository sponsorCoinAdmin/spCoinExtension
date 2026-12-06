// File: src/chain/RpcSpeedPicker.tsx
//
// 2026-12-06 (owner: a throttle in Config): how fast the wallet may ask a server. One small dropdown per server, shown in the network details (the row "Request speed"). Careful, Normal or Fast; the choice is kept per server and every tab of the wallet follows it (see rpcGate.ts).
// With the network's own RPC address (only its host is used) the row is for that server; without one it lists the servers the wallet has been asking so far.
'use client';
import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { formKitStyle } from '@sponsorcoin/spcoin-common/styles';
import { useState } from 'react';
import { RPC_SPEEDS, rpcGateHosts, rpcHostOf, rpcSpeedFor, setRpcSpeed } from './rpcGate';
function OneServer({ host, label }) {
    const [speed, setSpeed] = useState(() => rpcSpeedFor(host));
    return (_jsxs("label", { children: [label ? _jsxs("span", { children: [host, " "] }) : null, _jsx("select", { id: 'MERIT_RPC_SPEED_' + host.replace(/[^A-Za-z0-9]/g, '_'), style: formKitStyle.input, value: speed, onChange: (e) => { const next = e.target.value; setSpeed(next); setRpcSpeed(host, next); }, children: Object.keys(RPC_SPEEDS).map((level) => _jsx("option", { value: level, children: RPC_SPEEDS[level].label }, level)) })] }));
}
export default function RpcSpeedPicker({ rpcUrl }) {
    const own = rpcUrl ? rpcHostOf(rpcUrl) : '';
    const hosts = own ? [own] : rpcGateHosts();
    if (!hosts.length)
        return _jsx("span", { children: "Not used yet" });
    return _jsx(_Fragment, { children: hosts.map((host) => _jsx(OneServer, { host: host, label: hosts.length > 1 }, host)) });
}
