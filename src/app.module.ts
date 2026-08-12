import { Module } from '@nestjs/common';
import { SystemModule } from './modules/system/system.module';
import { AppConfigModule } from './shared/infrastructure/config/config.module';
import { LoggingModule } from './shared/infrastructure/logging/logging.module';
import { SharedModule } from './shared/shared.module';

@Module({
  // AppConfigModule first: LoggingModule injects the `app` namespace it loads.
  imports: [AppConfigModule, LoggingModule, SharedModule, SystemModule],
})
export class AppModule {}
