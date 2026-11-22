import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import {
  passwordSignInSchema,
  requestCodeSchema,
  setPasswordSchema,
  setThemeSchema,
  verifyCodeSchema,
  type PasswordSignInInput,
  type RequestCodeInput,
  type SessionUser,
  type SetPasswordInput,
  type SetThemeInput,
  type VerifyCodeInput,
} from "@app/contracts";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { zodPipe } from "../common/validation/zod.pipe.js";
import { ActingStaff } from "../common/staff/staff-context.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { AuthService, type SignInContext } from "./auth.service.js";
import { callerIp } from "./device.js";
import {
  PASSWORD_THROTTLE,
  REQUEST_CODE_THROTTLE,
  VERIFY_CODE_THROTTLE,
} from "./throttle.js";
import {
  CurrentSession,
  CurrentUser,
  SessionGuard,
  StaffGuard,
} from "./session.guard.js";

/** How many of your own sign-ins My account shows. The spec says 20. */
const MY_HISTORY_LIMIT = 20;

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // --- signing in ----------------------------------------------------------

  /**
   * Ask for a code.
   *
   * Always answers the same, whether or not the address has an account. The
   * sign-in screen of a closed B2B system must not be a way to find out who
   * Acme employs or who their clients are.
   */
  @Post("code")
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: REQUEST_CODE_THROTTLE })
  async requestCode(
    @Body(zodPipe(requestCodeSchema)) body: RequestCodeInput,
    @Req() request: Request,
  ) {
    await this.auth.requestCode(body.email, contextOf(request));

    return { sent: true };
  }

  @Post("code/verify")
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: VERIFY_CODE_THROTTLE })
  async verifyCode(
    @Body(zodPipe(verifyCodeSchema)) body: VerifyCodeInput,
    @Req() request: Request,
  ) {
    return this.auth.verifyCode(body.email, body.code, contextOf(request));
  }

  /** The optional password branch. Staff only; see the service. */
  @Post("password")
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: PASSWORD_THROTTLE })
  async signInWithPassword(
    @Body(zodPipe(passwordSignInSchema)) body: PasswordSignInInput,
    @Req() request: Request,
  ) {
    return this.auth.signInWithPassword(
      body.email,
      body.password,
      contextOf(request),
    );
  }

  @Post("sign-out")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  async signOut(@CurrentSession() sessionId: string) {
    await this.auth.signOut(sessionId);
  }

  // --- my account ----------------------------------------------------------

  /** Who am I. Answers for a client as well as a staff member. */
  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: SessionUser) {
    return user;
  }

  /** The spec's "My sign-in history (last 20)". */
  @Get("me/sign-ins")
  @UseGuards(SessionGuard)
  async mySignIns(@CurrentUser() user: SessionUser) {
    return this.auth.signInHistory(
      user.kind === "staff"
        ? { kind: "staff", id: user.staff.id }
        : { kind: "client", id: user.client.id },
      MY_HISTORY_LIMIT,
    );
  }

  /**
   * Set or change my password.
   *
   * Staff only: a password is admin-panel only, which is why this is behind
   * StaffGuard rather than SessionGuard.
   */
  @Put("me/password")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(StaffGuard)
  async setPassword(
    @ActingStaff() staff: StaffContext,
    @Body(zodPipe(setPasswordSchema)) body: SetPasswordInput,
  ) {
    await this.auth.setPassword(
      staff.staffId,
      body.password,
      body.current,
      sessionOf(staff),
    );
  }

  @Delete("me/password")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(StaffGuard)
  async removePassword(@ActingStaff() staff: StaffContext) {
    await this.auth.removePassword(staff.staffId, staff.name, {
      kind: "others",
      sessionId: sessionOf(staff),
    });
  }

  /** Light, Semi-dark or Dark, remembered per person. */
  @Patch("me/theme")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(StaffGuard)
  async setTheme(
    @ActingStaff() staff: StaffContext,
    @Body(zodPipe(setThemeSchema)) body: SetThemeInput,
  ) {
    await this.auth.setTheme(staff.staffId, body.theme);
  }
}

function contextOf(request: Request): SignInContext {
  return {
    userAgent: request.headers["user-agent"] ?? "",
    ip: callerIp(request.headers, request.ip),
  };
}

/**
 * The session a My-account request is acting from.
 *
 * StaffGuard always sets one; only a stubbed guard in a test leaves it null.
 * Refusing loudly there is the point: a missing id must never be read as
 * "keep no session", which would sign the person out of the page they are on.
 */
function sessionOf(staff: StaffContext): string {
  if (!staff.sessionId) {
    throw new Error("My account acts from a session, and this request has none.");
  }
  return staff.sessionId;
}
