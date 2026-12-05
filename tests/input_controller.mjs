import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/systems/input.js', import.meta.url), 'utf8');
const { InputController } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`);

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
    dispatch(type, event = {}) {
      for (const callback of listeners.get(type) || []) callback(event);
    }
  };
}

const fakeWindow = eventTarget();
const fakeDocument = eventTarget();
fakeDocument.getElementById = () => null;
fakeDocument.querySelectorAll = () => [];
fakeDocument.hidden = false;
fakeDocument.pointerLockElement = null;
globalThis.window = fakeWindow;
globalThis.document = fakeDocument;

const input = new InputController({ requestPointerLock() {} });

const key = (type, code, repeat = false) => fakeWindow.dispatch(type, {
  code, repeat, preventDefault() {}
});

key('keydown', 'ControlLeft');
assert.equal(input.consume('crouch'), true, 'left Ctrl should crouch');
key('keyup', 'ControlLeft');

key('keydown', 'KeyC');
assert.equal(input.consume('crouch'), true, 'C should crouch');
key('keyup', 'KeyC');

key('keydown', 'ControlRight');
assert.equal(input.consume('crouch'), true, 'right Ctrl should crouch');
key('keydown', 'KeyC');
assert.equal(input.consume('crouch'), false, 'Ctrl+C must not toggle crouch twice');
key('keyup', 'KeyC');
key('keyup', 'ControlRight');

key('keydown', 'ShiftLeft');
key('keydown', 'KeyW');
assert.equal(input.actions.run, true, 'Shift should enable running');
assert.equal(input.movement().moving, true, 'W should move before focus loss');
fakeWindow.dispatch('blur');
assert.equal(input.actions.run, false, 'blur should release run');
assert.equal(input.movement().moving, false, 'blur should release movement');
assert.equal(input.keys.size, 0, 'blur should clear held keys');

key('keydown', 'KeyD');
fakeDocument.hidden = true;
fakeDocument.dispatch('visibilitychange');
assert.equal(input.movement().moving, false, 'hidden tab should clear held movement');
assert.equal(input.keys.size, 0, 'hidden tab should clear held keys');

console.log('PASS: Ctrl/C crouch, Ctrl+C chord, and focus-loss input cleanup');
