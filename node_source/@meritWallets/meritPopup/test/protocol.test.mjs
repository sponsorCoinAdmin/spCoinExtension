import assert from 'node:assert/strict';
import { stamp, isClientMessage, isPopupMessage, validateMethod, isEventName, MeritProviderError, PROVIDER_ERRORS } from '../dist/protocol.js';

assert.equal(isClientMessage(stamp({ kind: 'init', clientId: 'a', config: {} })), true);
assert.equal(isClientMessage(stamp({ kind: 'hello' })), false, 'a popup kind is not a client message');
assert.equal(isPopupMessage(stamp({ kind: 'hello' })), true);
assert.equal(isPopupMessage({ kind: 'hello' }), false, 'no envelope');
assert.equal(isPopupMessage({ protocol: 'merit-popup', version: 2, kind: 'hello' }), false, 'wrong version');
assert.equal(isPopupMessage(null), false);
assert.equal(isPopupMessage('hello'), false);

assert.equal(validateMethod('eth_chainId', undefined), undefined);
assert.equal(validateMethod('eth_sendTransaction', [{ to: '0x1' }]), undefined);
assert.ok(validateMethod('evil', undefined));
assert.ok(validateMethod('eth_', undefined));
assert.ok(validateMethod(42, undefined));
assert.ok(validateMethod('eth_x', 'text'));
assert.ok(validateMethod('eth_x', ['x'.repeat(100_001)]), 'oversized params');
const loop = []; loop.push(loop);
assert.ok(validateMethod('eth_x', loop), 'circular params');

assert.equal(isEventName('accountsChanged'), true);
assert.equal(isEventName('__proto__'), false);

const e = new MeritProviderError(PROVIDER_ERRORS.USER_REJECTED, 'no', { a: 1 });
assert.deepEqual(e.toBody(), { code: 4001, message: 'no', data: { a: 1 } });
assert.deepEqual(new MeritProviderError(4900, 'x').toBody(), { code: 4900, message: 'x' });
console.log('PASS protocol');
