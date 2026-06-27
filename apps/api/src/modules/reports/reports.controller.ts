import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { ReportsService } from './reports.service';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('groups/:groupId/report')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('pdf')
  @ApiOperation({ summary: 'Gera relatório PDF do grupo' })
  async getPdf(
    @Param('groupId') groupId: string,
    @CurrentUser() user: any,
    @Res() res: Response,
  ) {
    const buffer = await this.reportsService.generateGroupPdf(groupId, user.id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="relatorio-grupo-${groupId}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
