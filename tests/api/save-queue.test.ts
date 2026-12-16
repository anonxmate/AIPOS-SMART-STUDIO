import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { expect, it, vi } from 'vitest';
import { saveBeforeReply } from '../../server/persistence/saveMiddleware.ts';

it('a client that leaves during a save does not let the next change start before that save settles', async () => {
  let settle!: () => void;
  const save = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)));
  const middleware = saveBeforeReply({ save } as never, { rawState: () => ({}) } as never, async () => undefined);
  const request = { method: 'POST', path: '/projects' } as Request;
  const response = () => Object.assign(new EventEmitter(), { json: () => undefined }) as unknown as Response;

  const first = response();
  middleware(request, first, () => first.json({}));
  const second = vi.fn();
  middleware(request, response(), second);
  await vi.waitFor(() => expect(save).toHaveBeenCalled());
  first.emit('close');
  await new Promise((resolve) => setTimeout(resolve, 20));

  expect(second).not.toHaveBeenCalled();
  settle();
  await vi.waitFor(() => expect(second).toHaveBeenCalled());
});
