import { Module } from '@nestjs/common';
import { HealthController } from './infrastructure/http/controllers/health.controller';
import { SystemInfoController } from './infrastructure/http/controllers/system-info.controller';

@Module({
  controllers: [SystemInfoController, HealthController],
})
export class SystemModule {}
