import {
  Catch,
  HttpException,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import { Logger } from "nestjs-pino";
import type { Response } from "express";
import { ZodError } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import {
  codeForStatus,
  type ErrorCode,
  type ErrorIssue,
  type ErrorResponse,
} from "./error-response.js";
import { uniqueConstraintFields } from "./prisma-error.js";

interface Mapped {
  status: number;
  code: ErrorCode;
  message: string;
  issues?: ErrorIssue[];
}

/**
 * Turns everything thrown anywhere into one response shape.
 *
 * Registered globally, so a handler never formats an error itself — it throws
 * a ZodError, a Nest HttpException or a Prisma error and this decides what the
 * caller sees. The rule that matters is the last branch: an unrecognised error
 * returns a generic 500 and the detail goes to the log, because the detail is
 * usually a stack trace or a SQL fragment.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const requestId = requestIdOf(http.getRequest());
    const mapped = this.map(exception);

    if (mapped.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error({ err: exception, requestId }, mapped.message);
    }

    const body: ErrorResponse = {
      error: {
        code: mapped.code,
        message: mapped.message,
        ...(mapped.issues ? { issues: mapped.issues } : {}),
        ...(requestId ? { requestId } : {}),
      },
    };

    response.status(mapped.status).json(body);
  }

  private map(exception: unknown): Mapped {
    if (exception instanceof ZodError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: "invalid_request",
        message: "The request did not match what this endpoint expects.",
        issues: issuesOf(exception),
      };
    }

    if (exception instanceof HttpException) {
      return fromHttpException(exception);
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return fromPrisma(exception);
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: "internal",
      message: "Something went wrong.",
    };
  }
}

/**
 * pino-http assigns `id` to every request — see `genReqId` in app.module.ts.
 * Read defensively: the filter is global, and a non-HTTP host carries no
 * request at all.
 */
function requestIdOf(request: unknown): string | undefined {
  if (typeof request !== "object" || request === null) return undefined;

  const { id } = request as { id?: unknown };
  return typeof id === "string" ? id : undefined;
}

function issuesOf(error: ZodError): ErrorIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

function fromHttpException(exception: HttpException): Mapped {
  const status = exception.getStatus();
  const payload = exception.getResponse();

  // A throw site can carry its own code and message:
  //   throw new ForbiddenException({ code: "forbidden", message: "..." })
  if (typeof payload === "object" && payload !== null) {
    const { code, message } = payload as { code?: ErrorCode; message?: unknown };

    return {
      status,
      code: code ?? codeForStatus(status),
      message: typeof message === "string" ? message : exception.message,
    };
  }

  return {
    status,
    code: codeForStatus(status),
    message: typeof payload === "string" ? payload : exception.message,
  };
}

/**
 * Only the two Prisma errors that are really a caller's fault get a specific
 * status. Everything else is a bug or an outage and stays a 500.
 */
function fromPrisma(error: Prisma.PrismaClientKnownRequestError): Mapped {
  const fields = uniqueConstraintFields(error);

  if (fields) {
    return {
      status: HttpStatus.CONFLICT,
      code: "conflict",
      message: fields.length
        ? `Another record already uses that ${fields.join(", ")}.`
        : "Another record already uses one of those values.",
    };
  }

  if (error.code === "P2025") {
    return {
      status: HttpStatus.NOT_FOUND,
      code: "not_found",
      message: "That record no longer exists.",
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    code: "internal",
    message: "Something went wrong.",
  };
}
