import { Module } from '@nestjs/common';

import { ProjectsModule } from '@/modules/projects/projects.module';

import { MilestoneRepository } from './milestone.repository';
import { MilestonesController } from './milestones.controller';
import { MilestonesService } from './milestones.service';

@Module({
  imports: [ProjectsModule],
  controllers: [MilestonesController],
  providers: [MilestonesService, MilestoneRepository],
})
export class MilestonesModule {}
