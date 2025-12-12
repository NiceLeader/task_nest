import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { MulterModule } from '@nestjs/platform-express';
import { TasksController } from './tasks.controller';
import { TasksService, TASK_QUEUE } from './tasks.service';
import { TaskProcessor } from './processors/task.processor';
import { Task, TaskSchema } from './schemas/task.schema';
import { ReservationsModule } from '../reservations/reservations.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Task.name, schema: TaskSchema }]),
    BullModule.registerQueue({
      name: TASK_QUEUE,
    }),
    MulterModule.register({
      dest: './uploads',
    }),
    ReservationsModule,
    WebsocketModule,
  ],
  controllers: [TasksController],
  providers: [TasksService, TaskProcessor],
  exports: [TasksService],
})
export class TasksModule {}
