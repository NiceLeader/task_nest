import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Model } from 'mongoose';
import { Queue } from 'bullmq';
import { v4 as uuidv4 } from 'uuid';
import { Task, TaskDocument, TaskStatus, ErrorReportItem } from './schemas/task.schema';

export const TASK_QUEUE = 'task-processing';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    @InjectModel(Task.name) private taskModel: Model<TaskDocument>,
    @InjectQueue(TASK_QUEUE) private taskQueue: Queue,
  ) {}

  async createTask(filePath: string): Promise<string> {
    const taskId = uuidv4();

    const task = new this.taskModel({
      taskId,
      filePath,
      status: TaskStatus.PENDING,
    });

    await task.save();
    this.logger.log(`Task created with ID: ${taskId}`);

    await this.taskQueue.add(
      'process-xlsx',
      { taskId, filePath },
      {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );

    this.logger.log(`Task ${taskId} added to queue`);
    return taskId;
  }

  async getTaskStatus(taskId: string): Promise<Task> {
    const task = await this.taskModel.findOne({ taskId }).exec();
    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }
    return task;
  }

  async getTaskReport(taskId: string): Promise<{ taskId: string; errors: ErrorReportItem[] }> {
    const task = await this.taskModel.findOne({ taskId }).exec();
    if (!task) {
      throw new NotFoundException(`Task with ID ${taskId} not found`);
    }
    return {
      taskId: task.taskId,
      errors: task.errorReport || [],
    };
  }

  async updateTaskStatus(
    taskId: string,
    status: TaskStatus,
    additionalData?: Partial<Task>,
  ): Promise<Task | null> {
    const updateData: Partial<Task> = { status, ...additionalData };
    if (status === TaskStatus.COMPLETED || status === TaskStatus.FAILED) {
      updateData.completedAt = new Date();
    }

    const task = await this.taskModel
      .findOneAndUpdate({ taskId }, updateData, { new: true })
      .exec();

    this.logger.log(`Task ${taskId} status updated to ${status}`);
    return task;
  }
}
