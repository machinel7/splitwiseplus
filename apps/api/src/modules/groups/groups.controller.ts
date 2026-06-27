import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { GroupsService } from './groups.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { JwtGuard } from '../auth/guards/jwt.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('groups')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('groups')
export class GroupsController {
  constructor(private groupsService: GroupsService) {}

  @Post()
  @ApiOperation({ summary: 'Criar novo grupo' })
  create(@CurrentUser() user: any, @Body() dto: CreateGroupDto) {
    return this.groupsService.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar grupos do usuário' })
  findMyGroups(@CurrentUser() user: any) {
    return this.groupsService.findMyGroups(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhes do grupo' })
  findById(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.findById(id, user.id);
  }

  @Get(':id/invite')
  @ApiOperation({ summary: 'Obter link de convite' })
  getInviteLink(@Param('id') id: string, @CurrentUser() user: any) {
    return this.groupsService.getInviteLink(id, user.id);
  }

  @Post(':id/invite')
  @ApiOperation({ summary: 'Convidar membro por e-mail' })
  inviteByEmail(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() dto: InviteMemberDto,
  ) {
    return this.groupsService.inviteByEmail(id, user.id, dto);
  }

  @Post('join/:inviteCode')
  @ApiOperation({ summary: 'Entrar no grupo via link de convite' })
  joinByInviteCode(@Param('inviteCode') code: string, @CurrentUser() user: any) {
    return this.groupsService.joinByInviteCode(code, user.id);
  }

  @Delete(':id/members/:memberId')
  @ApiOperation({ summary: 'Remover membro do grupo' })
  removeMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: any,
  ) {
    return this.groupsService.removeMember(id, user.id, memberId);
  }
}
