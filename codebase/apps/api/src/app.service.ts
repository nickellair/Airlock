import { Injectable } from "@nestjs/common";
import { orderStatusSchema, type OrderStatus } from "@app/contracts";

@Injectable()
export class AppService {
  getHello(): string {
    return "Hello World!";
  }

  /** Proves @app/contracts resolves and types correctly from the API. */
  getOrderStatuses(): OrderStatus[] {
    return [...orderStatusSchema.options];
  }
}
