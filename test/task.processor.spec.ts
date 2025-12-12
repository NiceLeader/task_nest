import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { TaskProcessor } from '../src/modules/tasks/processors/task.processor';
import { TasksService } from '../src/modules/tasks/tasks.service';
import { ReservationsService } from '../src/modules/reservations/reservations.service';
import { WebsocketGateway } from '../src/modules/websocket/websocket.gateway';
import { TaskStatus } from '../src/modules/tasks/schemas/task.schema';

describe('TaskProcessor', () => {
  let processor: TaskProcessor;
  let tasksService: jest.Mocked<TasksService>;
  let reservationsService: jest.Mocked<ReservationsService>;
  let websocketGateway: jest.Mocked<WebsocketGateway>;

  beforeEach(async () => {
    const mockTasksService = {
      updateTaskStatus: jest.fn().mockResolvedValue({}),
    };

    const mockReservationsService = {
      findByReservationId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };

    const mockWebsocketGateway = {
      emitTaskUpdate: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaskProcessor,
        {
          provide: TasksService,
          useValue: mockTasksService,
        },
        {
          provide: ReservationsService,
          useValue: mockReservationsService,
        },
        {
          provide: WebsocketGateway,
          useValue: mockWebsocketGateway,
        },
      ],
    }).compile();

    processor = module.get<TaskProcessor>(TaskProcessor);
    tasksService = module.get(TasksService);
    reservationsService = module.get(ReservationsService);
    websocketGateway = module.get(WebsocketGateway);
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  describe('process', () => {
    it('should update task status to IN_PROGRESS at start', async () => {
      const mockJob = {
        data: {
          taskId: 'test-task-id',
          filePath: './test/fixtures/empty.xlsx',
        },
      } as Job;

      // This will throw because the file doesn't exist, but we can verify
      // the initial status update was called
      try {
        await processor.process(mockJob);
      } catch {
        // Expected to fail
      }

      expect(tasksService.updateTaskStatus).toHaveBeenCalledWith(
        'test-task-id',
        TaskStatus.IN_PROGRESS,
      );
    });

    it('should emit websocket update when starting', async () => {
      const mockJob = {
        data: {
          taskId: 'test-task-id',
          filePath: './test/fixtures/empty.xlsx',
        },
      } as Job;

      try {
        await processor.process(mockJob);
      } catch {
        // Expected to fail
      }

      expect(websocketGateway.emitTaskUpdate).toHaveBeenCalledWith(
        'test-task-id',
        expect.objectContaining({
          status: TaskStatus.IN_PROGRESS,
        }),
      );
    });

    it('should update task to FAILED on error', async () => {
      const mockJob = {
        data: {
          taskId: 'test-task-id',
          filePath: './non-existent-file.xlsx',
        },
      } as Job;

      try {
        await processor.process(mockJob);
      } catch {
        // Expected to fail
      }

      expect(tasksService.updateTaskStatus).toHaveBeenCalledWith(
        'test-task-id',
        TaskStatus.FAILED,
        expect.objectContaining({
          errorMessage: expect.any(String),
        }),
      );
    });
  });
});
