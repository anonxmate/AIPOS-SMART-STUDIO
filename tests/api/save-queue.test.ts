import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { expect, it, vi } from 'vitest';
import { runWithWorkspace, type RequestWorkspace } from '../../server/persistence/requestWorkspace.ts';
import { saveBeforeReply } from '../../server/persistence/saveMiddleware.ts';

const view = { state: {}, contentVersion: 0, version: 0 } as unknown as RequestWorkspace;
const request = { method: 'POST', path: '/projects' } as Request;
const pause = () => new Promise((resolve) => setTimeout(resolve, 20));

class FakeResponse extends EventEmitter {
  statusCode = 200;
  closed = false;
  json() {
    return this;
  }
  leave() {
    this.closed = true;
    this.emit('close');
  }
}

function setUp() {
  const settle: (() => void)[] = [];
  const save = vi.fn(() => new Promise<void>((resolve) => settle.push(resolve)));
  const middleware = saveBeforeReply({ save, current: async () => view });
  const send = (res: FakeResponse, next: () => void) =>
    runWithWorkspace({ ...view, audit: null }, () => middleware(request, res as unknown as Response, next));
  return { settle, save, send };
}

it('a client that leaves during a save does not let the next change start before that save settles', async () => {
  const { settle, save, send } = setUp();
  const first = new FakeResponse();
  send(first, () => first.json());
  const second = vi.fn();
  send(new FakeResponse(), second);
  await vi.waitFor(() => expect(save).toHaveBeenCalled());

  first.leave();
  await pause();
  expect(second).not.toHaveBeenCalled();

  settle[0]();
  await vi.waitFor(() => expect(second).toHaveBeenCalled());
});

it('a client that leaves while waiting is skipped, and the one behind it still waits its turn', async () => {
  const { settle, save, send } = setUp();
  const first = new FakeResponse();
  send(first, () => first.json());
  const gone = new FakeResponse();
  const goneRan = vi.fn();
  send(gone, goneRan);
  const third = vi.fn();
  send(new FakeResponse(), third);
  await vi.waitFor(() => expect(save).toHaveBeenCalled());

  gone.leave();
  await pause();
  expect(third).not.toHaveBeenCalled();

  settle[0]();
  await vi.waitFor(() => expect(third).toHaveBeenCalled());
  expect(goneRan).not.toHaveBeenCalled();
});
