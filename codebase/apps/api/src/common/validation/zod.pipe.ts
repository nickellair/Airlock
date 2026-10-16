import { Injectable, type ArgumentMetadata, type PipeTransform } from "@nestjs/common";
import type { z } from "zod";

/**
 * Validates a query, param or body against a zod schema from @app/contracts.
 *
 * This is why there is no global ValidationPipe: that one needs class-validator
 * and decorated DTO classes, which would be a second definition of every shape
 * the contracts package already defines for both clients. Here the schema is
 * the DTO.
 *
 * It throws the ZodError untouched; ApiExceptionFilter turns it into a 400
 * with the field issues attached.
 *
 * Usage:
 *   list(@Query(zodPipe(orderQuerySchema)) query: OrderQuery) { ... }
 */
@Injectable()
class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown, _metadata: ArgumentMetadata): z.infer<T> {
    return this.schema.parse(value);
  }
}

export function zodPipe<T extends z.ZodType>(schema: T): PipeTransform {
  return new ZodPipe(schema);
}
