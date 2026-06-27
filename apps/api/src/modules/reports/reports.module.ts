import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { GroupsModule } from '../groups/groups.module';
import { DebtsModule } from '../debts/debts.module';

@Module({
  imports: [GroupsModule, DebtsModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
