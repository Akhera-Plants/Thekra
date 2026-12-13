import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type JwtPayload } from '../../common/decorators/current-user.decorator.js';
import { MaxBodyBytes } from '../../common/guards/max-body-bytes.guard.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard.js';
import { BetaNotesService } from './beta-notes.service.js';
import {
  BetaNoteDeviceDto,
  BetaNoteScreenshotDto,
  CreateBetaNoteDto,
  MyBetaNotesQueryDto,
  UpdateBetaNoteDto,
} from './dto/beta-note.dto.js';

/** 300 KB: the screenshot body (base64 up to 280 000 characters) and its key. */
const SCREENSHOT_BODY_BYTES = 300_000;
const NOTE_BODY_BYTES = 16_384;

/**
 * Beta testers' notes («ملاحظة»). No login needed: the device key owns the notes, and a token, when sent, lets the
 * account see its notes from any device. Limits: 20 writes a minute per address here; in the service a daily cap per
 * writer (account, or address for the day), a global daily cap and caps on stored screenshots; and small bodies.
 */
@Controller('beta-notes')
@UseGuards(OptionalJwtAuthGuard)
export class BetaNotesController {
  constructor(private readonly notes: BetaNotesService) {}

  @Get()
  listMine(@Query() query: MyBetaNotesQueryDto, @CurrentUser() user: JwtPayload | undefined) {
    return this.notes.listMine({ deviceKey: query.deviceKey, userId: user?.sub }, query.path);
  }

  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(MaxBodyBytes(NOTE_BODY_BYTES))
  create(@Body() dto: CreateBetaNoteDto, @CurrentUser() user: JwtPayload | undefined, @Ip() ip: string | undefined) {
    return this.notes.create(dto, { deviceKey: dto.deviceKey, userId: user?.sub, ip });
  }

  @Patch(':id')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(MaxBodyBytes(NOTE_BODY_BYTES))
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBetaNoteDto,
    @CurrentUser() user: JwtPayload | undefined,
  ) {
    return this.notes.update(id, dto, { deviceKey: dto.deviceKey, userId: user?.sub });
  }

  @Put(':id/screenshot')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseGuards(MaxBodyBytes(SCREENSHOT_BODY_BYTES))
  setScreenshot(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BetaNoteScreenshotDto,
    @CurrentUser() user: JwtPayload | undefined,
  ) {
    return this.notes.setScreenshot(id, dto, { deviceKey: dto.deviceKey, userId: user?.sub });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: BetaNoteDeviceDto,
    @CurrentUser() user: JwtPayload | undefined,
  ) {
    return this.notes.remove(id, { deviceKey: query.deviceKey, userId: user?.sub });
  }
}
