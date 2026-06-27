import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DebtsService } from './debts.service';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('debts')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('groups/:groupId/debts')
export class DebtsController {
  constructor(private debtsService: DebtsService) {}

  @Get()
  @ApiOperation({
    summary: 'Calcula e retorna o resumo de dívidas simplificadas do grupo',
  })
  calculate(@Param('groupId') groupId: string, @CurrentUser() user: any) {
    return this.debtsService.calculateForGroup(groupId, user.id);
  }
}
