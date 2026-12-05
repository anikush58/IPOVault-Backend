import { Global, Module } from '@nestjs/common';
import { IpoSyncVersionService } from './ipo-sync-version.service';

@Global()
@Module({
  providers: [IpoSyncVersionService],
  exports: [IpoSyncVersionService],
})
export class IpoSyncModule {}
