import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('expenses')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('groups/:groupId/expenses')
export class ExpensesController {
  constructor(private expensesService: ExpensesService) {}

  @Post()
  @ApiOperation({ summary: 'Adicionar despesa ao grupo' })
  create(
    @Param('groupId') groupId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.expensesService.create(groupId, user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar despesas do grupo' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date' })
  @ApiQuery({ name: 'paidById', required: false })
  findAll(
    @Param('groupId') groupId: string,
    @CurrentUser() user: any,
    @Query('category') category?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('paidById') paidById?: string,
  ) {
    return this.expensesService.findByGroup(groupId, user.id, {
      category,
      from,
      to,
      paidById,
    });
  }

  @Patch(':expenseId')
  @ApiOperation({ summary: 'Editar despesa' })
  update(
    @Param('expenseId') expenseId: string,
    @CurrentUser() user: any,
    @Body() dto: Partial<CreateExpenseDto>,
  ) {
    return this.expensesService.update(expenseId, user.id, dto);
  }

  @Delete(':expenseId')
  @ApiOperation({ summary: 'Excluir despesa' })
  delete(@Param('expenseId') expenseId: string, @CurrentUser() user: any) {
    return this.expensesService.delete(expenseId, user.id);
  }

  @Post('settlements')
  @ApiOperation({ summary: 'Registrar pagamento manual de dívida' })
  createSettlement(
    @Param('groupId') groupId: string,
    @CurrentUser() user: any,
    @Body() body: { toUserId: string; amount: number; note?: string },
  ) {
    return this.expensesService.createSettlement(
      groupId,
      user.id,
      body.toUserId,
      body.amount,
      body.note,
    );
  }
}
