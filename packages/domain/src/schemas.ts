import { z } from "zod";
import { EVENT_TYPES } from "./events.js";

const jsonValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(z.string(), jsonValue),
  ]),
);

const attributeValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(attributeValue),
  ]),
);

export const agentEventSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    eventId: z.string().uuid(),
    sessionId: z.string().uuid(),
    traceId: z.string().regex(/^[a-f0-9]{32}$/),
    spanId: z
      .string()
      .regex(/^[a-f0-9]{16}$/)
      .optional(),
    parentSpanId: z
      .string()
      .regex(/^[a-f0-9]{16}$/)
      .optional(),
    producer: z.object({
      id: z.string().min(1).max(128),
      version: z.string().min(1).max(64),
      instanceId: z.string().min(1).max(128),
      sequence: z.number().int().nonnegative(),
    }),
    type: z.enum(EVENT_TYPES),
    occurredAt: z.string().datetime({ offset: true }),
    observedAt: z.string().datetime({ offset: true }),
    attributes: z.record(z.string().max(256), attributeValue),
    payload: z.record(z.string(), jsonValue),
    extensions: z.record(z.string(), jsonValue).optional(),
  })
  .strict();

export const eventBatchSchema = z
  .object({
    batchId: z.string().uuid(),
    sentAt: z.string().datetime({ offset: true }),
    events: z.array(agentEventSchema).min(1).max(500),
  })
  .strict();

export type EventBatch = z.infer<typeof eventBatchSchema>;
