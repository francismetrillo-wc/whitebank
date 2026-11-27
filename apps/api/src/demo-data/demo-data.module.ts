import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/applications.module';
import { AuthModule } from '../auth/auth.module';
import { DemoDataService } from './demo-data.service';

@Module({
  imports: [AuthModule, ApplicationsModule],
  providers: [DemoDataService],
})
export class DemoDataModule {}
