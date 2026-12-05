import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Logger,
  Optional,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env';
import { ConsoleService } from './console.service';
import { renderConsoleHtml } from './console.ui';
import { FAVICON_PNG_BASE64 } from './console.favicon';
import {
  CONSOLE_SESSION_COOKIE,
  ConsoleEnabledGuard,
  createSessionToken,
  getConsoleSessionSecret,
  parseCookies,
  timingSafeCompare,
  verifySessionToken,
} from './console.guard';
import { AdminIpoService } from '../admin/admin-ipo.service';
import {
  AdminIpoQueryDto,
  BulkAdminIpoActionDto,
  BulkUpdateLifecycleStatusDto,
  ConfigureAllotmentDto,
  CreateAdminIpoDto,
  UpdateAdminIpoDto,
} from '../admin/admin-ipo.dto';
import { IpoGuruService } from '../ipo-guru/ipo-guru.service';
import { IpoGuruV1Ipo } from '../ipo-guru/ipo-guru.types';
import { IpoTimelineSchedulerService } from '../ipos/ipo-timeline-scheduler.service';
import { UserEntitlementService } from '../user/user-entitlement.service';
import { UserFeedbackService } from '../user/user-feedback.service';
import {
  feedbackListQuerySchema,
  updateFeedbackBodySchema,
} from '../user/dto/user-feedback.dto';
import { ProPlanService } from '../pro-plan/pro-plan.service';
import {
  createProPlanSchema,
  proPlanQuerySchema,
  updateProPlanSchema,
} from '../pro-plan/dto/pro-plan.dto';
import { NotificationTemplateService } from '../notifications/notification-template.service';
import {
  createNotificationTemplateSchema,
  notificationTemplateQuerySchema,
  updateNotificationTemplateSchema,
} from '../notifications/dto/notification-template.dto';

@Controller('console')
@UseGuards(ConsoleEnabledGuard)
export class ConsoleController {
  private readonly logger = new Logger(ConsoleController.name);

  constructor(
    private readonly consoleService: ConsoleService,
    private readonly adminIpoService: AdminIpoService,
    private readonly ipoGuruService: IpoGuruService,
    private readonly ipoTimelineSchedulerService: IpoTimelineSchedulerService,
    private readonly userEntitlementService: UserEntitlementService,
    private readonly userFeedbackService: UserFeedbackService,
    private readonly proPlanService: ProPlanService,
    private readonly configService: ConfigService<Env, true>,
    @Optional()
    private readonly notificationTemplateService?: NotificationTemplateService,
  ) {}


  /**
   * Serves the self-contained, browser-accessible IPOVault Data Console HTML web UI.
   */
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
  @Header('Pragma', 'no-cache')
  @Header('Expires', '0')
  getConsoleUi(@Res() res?: Response): string | void {
    const html = renderConsoleHtml('/api/v1/console/api');
    if (res && typeof res.setHeader === 'function' && typeof res.send === 'function') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.send(html);
      return html;
    }
    return html;
  }

  /**
   * Serves the IPOVault favicon.
   */
  @Get(['favicon.png', 'favicon.ico', 'api/favicon.png', 'api/favicon.ico'])
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=86400')
  getFavicon(@Res() res: Response) {
    const buffer = Buffer.from(FAVICON_PNG_BASE64, 'base64');
    if (res && typeof res.setHeader === 'function' && typeof res.end === 'function') {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Content-Length', buffer.length.toString());
      res.end(buffer);
      return;
    }
    return buffer;
  }

  /**
   * Authenticate console admin credentials and issue signed httpOnly session cookie and token.
   */
  @Post('api/login')
  @Header('Content-Type', 'application/json')
  async login(
    @Body() body: Record<string, unknown>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const configuredUsername =
      this.configService.get('CONSOLE_ADMIN_USERNAME', { infer: true }) ||
      'admin';
    const adminApiKey = this.configService.get('ADMIN_API_KEY', { infer: true });
    const configuredPassword =
      this.configService.get('CONSOLE_ADMIN_PASSWORD', { infer: true }) ||
      adminApiKey ||
      'admin';

    const providedUsername =
      typeof body?.username === 'string' ? (body.username as string).trim() : '';
    const providedPassword =
      typeof body?.password === 'string' ? (body.password as string) : '';

    if (!providedUsername || !providedPassword) {
      throw new UnauthorizedException('Username and password required');
    }

    const isUserValid = timingSafeCompare(providedUsername, configuredUsername);
    const isPassValid =
      timingSafeCompare(providedPassword, configuredPassword) ||
      (adminApiKey ? timingSafeCompare(providedPassword, adminApiKey) : false);

    if (!isUserValid || !isPassValid) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const secret = getConsoleSessionSecret(this.configService);
    const token = createSessionToken(configuredUsername, secret);

    const isHttps =
      req.secure ||
      req.headers?.['x-forwarded-proto'] === 'https' ||
      req.headers?.['x-forwarded-ssl'] === 'on';

    res.cookie(CONSOLE_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return {
      success: true,
      username: configuredUsername,
      token,
    };
  }

  /**
   * Log out from console session by clearing httpOnly session cookie.
   */
  @Post('api/logout')
  @Header('Content-Type', 'application/json')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const isHttps =
      req.secure ||
      req.headers?.['x-forwarded-proto'] === 'https' ||
      req.headers?.['x-forwarded-ssl'] === 'on';

    res.clearCookie(CONSOLE_SESSION_COOKIE, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
    });
    return { success: true };
  }

  /**
   * Check active console session state.
   */
  @Get('api/session')
  async getSession(@Req() req: Request) {
    const authHeader = req.headers?.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined;
    const customHeaderToken = req.headers?.['x-console-token'] as string | undefined;
    const cookies = parseCookies(req.headers?.cookie);
    const token = bearerToken || customHeaderToken || cookies[CONSOLE_SESSION_COOKIE];

    const secret = getConsoleSessionSecret(this.configService);
    const verification = verifySessionToken(token, secret);
    if (!verification.valid) {
      throw new UnauthorizedException('Unauthenticated');
    }
    return { authenticated: true, username: verification.username };
  }

  /**
   * Read-only dashboard operational metrics for the console.
   */
  @Get('api/dashboard')
  async getDashboardSummary() {
    return this.consoleService.getDashboardSummary();
  }

  /**
   * Notification pipeline operational summary (Zero-Recipient Secrets).
   */
  @Get('api/notifications')
  async getNotificationOpsSummary() {
    return this.consoleService.getNotificationOpsSummary();
  }

  // ==========================================
  // NOTIFICATION TEMPLATES CONSOLE ENDPOINTS
  // ==========================================

  private requireTemplateService(): NotificationTemplateService {
    if (!this.notificationTemplateService) {
      throw new BadRequestException('NotificationTemplateService is unavailable');
    }
    return this.notificationTemplateService;
  }

  @Get('api/notification-templates')
  async listNotificationTemplates(@Query() query: Record<string, unknown>) {
    const validated = notificationTemplateQuerySchema.parse(query);
    return this.requireTemplateService().listTemplates(validated);
  }

  @Post('api/notification-templates')
  async createNotificationTemplate(@Body() body: Record<string, unknown>) {
    const validated = createNotificationTemplateSchema.parse(body);
    return this.requireTemplateService().createTemplate(validated);
  }

  @Get('api/notification-templates/:id')
  async getNotificationTemplateDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.requireTemplateService().getTemplateById(id);
  }

  @Patch('api/notification-templates/:id')
  async updateNotificationTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const validated = updateNotificationTemplateSchema.parse(body);
    return this.requireTemplateService().updateTemplate(id, validated);
  }

  @Post('api/notification-templates/:id/publish')
  async publishNotificationTemplate(@Param('id', ParseUUIDPipe) id: string) {
    return this.requireTemplateService().publishTemplate(id);
  }

  @Post('api/notification-templates/:id/unpublish')
  async unpublishNotificationTemplate(@Param('id', ParseUUIDPipe) id: string) {
    return this.requireTemplateService().unpublishTemplate(id);
  }

  @Post('api/notification-templates/:id/reset')
  async resetNotificationTemplate(@Param('id', ParseUUIDPipe) id: string) {
    return this.requireTemplateService().resetToDefault(id);
  }

  @Delete('api/notification-templates/:id')
  async deleteNotificationTemplate(@Param('id', ParseUUIDPipe) id: string) {
    return this.requireTemplateService().deleteTemplate(id);
  }

  /**
   * Allotment check operations aggregate summary (Zero-PAN).
   */
  @Get('api/allotment')
  async getAllotmentOpsSummary() {
    return this.consoleService.getAllotmentOpsSummary();
  }

  // ==========================================
  // MANUAL IPOs CONSOLE MANAGEMENT ENDPOINTS
  // ==========================================

  @Get('api/manual-ipos')
  async listManualIpos(@Query() query: AdminIpoQueryDto) {
    return this.adminIpoService.listIpos(query);
  }

  @Post('api/manual-ipos')
  async createManualIpo(@Body() dto: CreateAdminIpoDto) {
    return this.adminIpoService.createIpo(dto);
  }

  @Get('api/manual-ipos/:id')
  async getManualIpoDetail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminIpoService.getIpoDetail(id);
  }

  @Patch('api/manual-ipos/:id')
  async updateManualIpo(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAdminIpoDto,
  ) {
    return this.adminIpoService.updateIpo(id, dto);
  }

  @Post('api/manual-ipos/bulk/status')
  async bulkUpdateManualIpoStatus(@Body() dto: BulkUpdateLifecycleStatusDto) {
    return this.adminIpoService.bulkUpdateStatus(dto.ids, dto.status);
  }

  @Post('api/manual-ipos/bulk/publish')
  async bulkPublishManualIpos(@Body() dto: BulkAdminIpoActionDto) {
    return this.adminIpoService.bulkPublish(dto.ids);
  }

  @Post('api/manual-ipos/bulk/unpublish')
  async bulkUnpublishManualIpos(@Body() dto: BulkAdminIpoActionDto) {
    return this.adminIpoService.bulkUnpublish(dto.ids);
  }

  @Post('api/manual-ipos/bulk/archive')
  async bulkArchiveManualIpos(@Body() dto: BulkAdminIpoActionDto) {
    return this.adminIpoService.bulkArchive(dto.ids);
  }

  @Post('api/manual-ipos/bulk/delete')
  async bulkDeleteManualIpos(@Body() dto: BulkAdminIpoActionDto) {
    return this.adminIpoService.bulkDelete(dto.ids);
  }

  @Post('api/manual-ipos/:id/publish')
  async publishManualIpo(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminIpoService.publishIpo(id);
  }

  @Post('api/manual-ipos/:id/unpublish')
  async unpublishManualIpo(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminIpoService.unpublishIpo(id);
  }

  @Delete('api/manual-ipos/:id')
  async deleteManualIpo(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminIpoService.deleteIpo(id);
  }

  @Post('api/manual-ipos/:id/archive')
  async archiveManualIpo(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminIpoService.archiveIpo(id);
  }

  @Post('api/manual-ipos/:id/unarchive')
  async unarchiveManualIpo(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminIpoService.unarchiveIpo(id);
  }

  @Post('api/manual-ipos/:id/allotment-config')
  async configureManualIpoAllotment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ConfigureAllotmentDto,
  ) {
    return this.adminIpoService.configureAllotment(id, dto);
  }

  // ==========================================
  // IPO GURU v2 INSPECTION, STATUS & SYNC ENDPOINTS
  // ==========================================

  /**
   * Retrieves operational usage counter, budget status, and next scheduled automatic sync.
   */
  @Get('api/ipo-guru/status')
  async getIpoGuruStatus() {
    return this.ipoGuruService.getStatus();
  }

  /**
   * Manual one-shot fetch from IPO Guru v2 API.
   *
   * READ-ONLY: does NOT insert/update/delete anything in the database.
   * Budget enforced: shares 10 requests/day, 1 request/minute quota with scheduler.
   * API key is read from IPOGURU_API_KEY env var and never returned in this response.
   */
  @Post('api/ipo-guru/fetch')
  async fetchIpoGuruData() {
    try {
      return await this.ipoGuruService.fetchIpos('MANUAL');
    } catch (err: unknown) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`IPO Guru fetch error: ${msg}`);
      throw new BadRequestException({
        message: 'IPO Guru fetch failed',
        details: msg,
      });
    }
  }

  /**
   * Manual transactional synchronization of IPO Guru v2 data into canonical IPOVault database.
   * Budget enforced: shares 10 requests/day, 1 request/minute quota with scheduler.
   */
  @Post('api/ipo-guru/sync')
  async syncIpoGuruData(@Body() body?: { ipos?: IpoGuruV1Ipo[] }) {
    try {
      return await this.ipoGuruService.syncIpos('MANUAL', undefined, body?.ipos);
    } catch (err: unknown) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`IPO Guru sync error: ${msg}`);
      throw new BadRequestException({
        message: 'IPO Guru sync failed',
        details: msg,
      });
    }
  }

  /**
   * Paginated list of recent IPO sync runs for the Sync Activity Logs tab.
   */
  @Get('api/sync-logs')
  async listSyncRuns(
    @Query('trigger') trigger?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = parseInt(page || '', 10);
    const parsedLimit = parseInt(limit || '', 10);
    const safePage = isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const safeLimit = isNaN(parsedLimit) || parsedLimit < 1 ? 20 : Math.min(parsedLimit, 100);

    return this.consoleService.getSyncRuns(trigger, safePage, safeLimit);
  }

  /**
   * Detailed IPO items with field-level diffs for a specific sync run.
   */
  @Get('api/sync-logs/:runId')
  async getSyncRunDetails(
    @Param('runId', new ParseUUIDPipe({ version: '4' })) runId: string,
    @Query('action') action?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = parseInt(page || '', 10);
    const parsedLimit = parseInt(limit || '', 10);
    const safePage = isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const safeLimit = isNaN(parsedLimit) || parsedLimit < 1 ? 50 : Math.min(parsedLimit, 200);

    return this.consoleService.getSyncRunDetails(runId, action, q, safePage, safeLimit);
  }

  /**
   * Manually checks all IPOs in ALLOTMENT_PENDING status with official registrar lookup
   * and automatically transitions confirmed IPOs to ALLOTMENT_COMPLETED (Allotment Out).
   */
  @Post('api/allotment/check-awaited')
  async checkAllotmentAwaited() {
    try {
      return await this.ipoTimelineSchedulerService.checkAllotmentForAwaitedIpos();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Manual allotment check error: ${msg}`);
      throw new BadRequestException({
        message: 'Manual allotment check failed',
        details: msg,
      });
    }
  }

  // ==========================================
  // USER MANAGEMENT & PRO ENTITLEMENT ENDPOINTS
  // ==========================================

  /**
   * Searchable/paginated registered users for console User Management.
   * SECURITY: Never returns sensitive fields (no PANs, passwords, tokens, broker credentials).
   */
  @Get('api/users')
  async listUsers(
    @Query('q') q?: string,
    @Query('tier') tier?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = parseInt(page || '', 10);
    const parsedLimit = parseInt(limit || '', 10);

    const safePage = isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const safeLimit =
      isNaN(parsedLimit) || parsedLimit < 1 ? 20 : Math.min(100, parsedLimit);
    const safeTier =
      tier === 'PRO' || tier === 'NON_PRO' ? tier : 'ALL';

    return this.userEntitlementService.listUsers({
      q,
      tier: safeTier,
      page: safePage,
      limit: safeLimit,
    });
  }

  /**
   * User detail with full access tier history and audit log.
   */
  @Get('api/users/:uid')
  async getUserDetail(@Param('uid') uid: string) {
    if (!uid || !uid.trim()) {
      throw new BadRequestException('User ID is required');
    }
    return this.userEntitlementService.getUserDetail(uid);
  }

  /**
   * Grant or revoke Pro access for an individual user.
   * Server-authoritative: updates persistent entitlement and writes audit log.
   */
  @Post('api/users/:uid/entitlement')
  async updateUserEntitlement(
    @Param('uid') uid: string,
    @Body() body: Record<string, unknown>,
    @Req() req: Request,
  ) {
    const newTier = body?.tier;
    if (newTier !== 'PRO' && newTier !== 'NON_PRO') {
      throw new BadRequestException("Tier must be either 'PRO' or 'NON_PRO'");
    }
    const reason =
      typeof body?.reason === 'string' ? body.reason.trim() : undefined;
    const adminUser = (req as any)?.user?.username || 'admin';
    const ip = req.ip || (req.headers?.['x-forwarded-for'] as string) || '';

    return this.userEntitlementService.updateUserEntitlement(
      uid,
      newTier,
      adminUser,
      reason,
      ip,
    );
  }

  // ==========================================
  // PRO PLAN MANAGEMENT ENDPOINTS
  // ==========================================

  /**
   * List all Pro Plans with optional status filtering and search.
   */
  @Get('api/pro-plans')
  async listProPlans(@Query() query: Record<string, unknown>) {
    const validated = proPlanQuerySchema.parse(query);
    return this.proPlanService.listAdminPlans(validated);
  }

  /**
   * Create a new Pro Plan with ordered benefits.
   */
  @Post('api/pro-plans')
  async createProPlan(@Body() body: Record<string, unknown>) {
    const validated = createProPlanSchema.parse(body);
    return this.proPlanService.createPlan(validated);
  }

  /**
   * Get single Pro Plan details with ordered benefits.
   */
  @Get('api/pro-plans/:id')
  async getProPlanDetail(@Param('id') id: string) {
    return this.proPlanService.getPlanById(id);
  }

  /**
   * Update an existing Pro Plan and its benefits.
   */
  @Patch('api/pro-plans/:id')
  async updateProPlan(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const validated = updateProPlanSchema.parse(body);
    return this.proPlanService.updatePlan(id, validated);
  }

  /**
   * Publish a Pro Plan, making it visible to the mobile app.
   */
  @Post('api/pro-plans/:id/publish')
  async publishProPlan(@Param('id') id: string) {
    return this.proPlanService.publishPlan(id);
  }

  /**
   * Unpublish a Pro Plan, removing it from mobile view to draft status.
   */
  @Post('api/pro-plans/:id/unpublish')
  async unpublishProPlan(@Param('id') id: string) {
    return this.proPlanService.unpublishPlan(id);
  }

  /**
   * Soft-archive a Pro Plan without destructive deletion.
   */
  @Post('api/pro-plans/:id/archive')
  async archiveProPlan(@Param('id') id: string) {
    return this.proPlanService.archivePlan(id);
  }

  // ==========================================
  // USER FEEDBACK ENDPOINTS
  // ==========================================

  /**
   * Lists user feedback / support messages submitted from the mobile app.
   */
  @Get('api/feedback')
  async listFeedback(@Query() query: Record<string, unknown>) {
    const validated = feedbackListQuerySchema.parse(query);
    return this.userFeedbackService.listFeedback(validated);
  }

  /**
   * Updates feedback status (OPEN / RESOLVED) and optional admin note.
   */
  @Patch('api/feedback/:id')
  async updateFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    const validated = updateFeedbackBodySchema.parse(body);
    return this.userFeedbackService.updateFeedback(id, validated);
  }
}

