// File: src/page/opener.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 7.4): the POPUP side of the handshake and the messages after it.
// The popup learns who opened it ONLY by a message from window.opener whose origin is exactly on the client record's list and whose clientId matches; anything else is ignored. Until then it says hello to each registered origin (a hello only tells a page that a wallet popup exists, it carries nothing secret).
// Rules: every message is checked by event.source AND event.origin; the config is validated (config.ts) with limits from the signed record, and what is rejected is reported back.
import { isClientMessage, stamp } from '../protocol.js';
import { isAllowedOrigin } from '../origin.js';
import { validateConfig, mergeConfig } from '../config.js';
import { routeRequest } from './router.js';
import { parseRect } from './placement.js';
export function awaitOpenerInit({ record, handlers, timeoutMs = 10000, env, onConfig, onPlace, onEnd }) {
    const opener = env.opener;
    if (!opener)
        return Promise.resolve({ mode: 'standalone', reason: 'not opened by another page' });
    const limits = { iconOrigins: record.origins, chains: record.chains };
    return new Promise((resolve) => {
        let session;
        let origin;
        let config = {};
        let helloTimer;
        let timeout;
        let watcher;
        const send = (message) => {
            if (origin && !opener.closed)
                opener.postMessage(message, origin);
        };
        const onMessage = (event) => {
            if (event.source !== opener)
                return;
            if (!isAllowedOrigin(event.origin, record.origins))
                return;
            if (!isClientMessage(event.data))
                return;
            const message = event.data;
            if (!session) {
                if (message.kind !== 'init' || message.clientId !== record.clientId)
                    return;
                origin = event.origin;
                const checked = validateConfig(message.config, limits);
                config = checked.config;
                env.clearInterval(helloTimer);
                env.clearTimeout(timeout);
                session = {
                    origin,
                    clientId: record.clientId,
                    config: () => config,
                    emit: (name, data) => send(stamp({ kind: 'event', name, ...(data !== undefined ? { data } : {}) })),
                    end: () => {
                        env.removeEventListener('message', onMessage);
                        env.clearInterval(watcher);
                    },
                };
                onConfig?.(config);
                send(stamp({ kind: 'ready', origin, clientId: record.clientId, rejected: checked.rejected }));
                watcher = env.setInterval(() => {
                    if (opener.closed) {
                        session?.end();
                        onEnd?.();
                    }
                }, 1000);
                resolve({ mode: 'embedded', session });
                return;
            }
            if (event.origin !== session.origin)
                return;
            if (message.kind === 'update') {
                const checked = validateConfig(message.patch, limits);
                config = mergeConfig(config, checked.config);
                onConfig?.(config);
                send(stamp({ kind: 'applied', rejected: checked.rejected }));
            }
            else if (message.kind === 'request') {
                const id = message.id;
                void routeRequest(handlers, message.method, message.params).then((r) => {
                    send(r.ok
                        ? stamp({ kind: 'response', id, ok: true, ...(r.result !== undefined ? { result: r.result } : {}) })
                        : stamp({ kind: 'response', id, ok: false, error: r.error }));
                });
            }
            else if (message.kind === 'place') {
                const rect = parseRect(message.rect);
                if (rect)
                    onPlace?.(rect);
            }
            else if (message.kind === 'bye') {
                session.end();
                onEnd?.();
            }
        };
        env.addEventListener('message', onMessage);
        const sayHello = () => {
            for (const target of record.origins) {
                try {
                    opener.postMessage(stamp({ kind: 'hello' }), target);
                }
                catch {
                    /* an origin that cannot be reached is skipped */
                }
            }
        };
        sayHello();
        helloTimer = env.setInterval(sayHello, 250);
        timeout = env.setTimeout(() => {
            if (session)
                return;
            env.clearInterval(helloTimer);
            env.removeEventListener('message', onMessage);
            resolve({ mode: 'standalone', reason: 'the page that opened this window did not identify itself' });
        }, timeoutMs);
    });
}
