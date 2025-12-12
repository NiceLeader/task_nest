import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { TasksService, TASK_QUEUE } from '../tasks.service';
import { ReservationsService } from '../../reservations/reservations.service';
import { TaskStatus, ErrorReportItem } from '../schemas/task.schema';
import { ReservationDto } from '../dto/reservation.dto';
import { ReservationStatus } from '../../reservations/schemas/reservation.schema';
import { WebsocketGateway } from '../../websocket/websocket.gateway';

interface JobData {
  taskId: string;
  filePath: string;
}

interface XlsxRow {
  reservation_id?: string | number;
  guest_name?: string;
  status?: string;
  check_in_date?: string | Date;
  check_out_date?: string | Date;
}

@Processor(TASK_QUEUE)
export class TaskProcessor extends WorkerHost {
  private readonly logger = new Logger(TaskProcessor.name);

  constructor(
    private readonly tasksService: TasksService,
    private readonly reservationsService: ReservationsService,
    private readonly websocketGateway: WebsocketGateway,
  ) {
    super();
  }

  async process(job: Job<JobData>): Promise<void> {
    const { taskId, filePath } = job.data;
    this.logger.log(`Processing task ${taskId}`);

    await this.tasksService.updateTaskStatus(taskId, TaskStatus.IN_PROGRESS);
    this.websocketGateway.emitTaskUpdate(taskId, {
      status: TaskStatus.IN_PROGRESS,
    });

    const errorReport: ErrorReportItem[] = [];
    const seenIds = new Set<string>();
    let processedRows = 0;
    let totalRows = 0;

    try {
      const workbook = XLSX.readFile(filePath, { cellDates: true });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      const rows: XlsxRow[] = XLSX.utils.sheet_to_json(worksheet, {
        header: ['reservation_id', 'guest_name', 'status', 'check_in_date', 'check_out_date'],
        range: 1,
        raw: false,
        dateNF: 'yyyy-mm-dd',
      });

      totalRows = rows.length;
      await this.tasksService.updateTaskStatus(taskId, TaskStatus.IN_PROGRESS, {
        totalRows,
      });

      for (let i = 0; i < rows.length; i++) {
        const rowNumber = i + 2; // +2 because we skip header and arrays are 0-indexed
        const row = rows[i];

        try {
          // Check for empty row
          if (!row.reservation_id && !row.guest_name && !row.status) {
            continue;
          }

          // Check for duplicates within file
          if (row.reservation_id && seenIds.has(String(row.reservation_id))) {
            errorReport.push({
              row: rowNumber,
              reason: 'Duplikat ID rezerwacji w pliku',
              suggestion: 'Usuń zduplikowany wiersz lub popraw ID rezerwacji',
            });
            continue;
          }

          if (row.reservation_id) {
            seenIds.add(String(row.reservation_id));
          }

          // Parse dates
          let checkInDate = row.check_in_date;
          let checkOutDate = row.check_out_date;

          if (row.check_in_date instanceof Date) {
            checkInDate = row.check_in_date.toISOString().split('T')[0];
          }
          if (row.check_out_date instanceof Date) {
            checkOutDate = row.check_out_date.toISOString().split('T')[0];
          }

          const reservationData = {
            reservationId: String(row.reservation_id || ''),
            guestName: String(row.guest_name || ''),
            status: String(row.status || '').toLowerCase(),
            checkInDate: checkInDate,
            checkOutDate: checkOutDate,
          };

          const dto = plainToInstance(ReservationDto, reservationData);
          const validationErrors = validateSync(dto, {
            skipMissingProperties: false,
          });

          if (validationErrors.length > 0) {
            const errorMessages = validationErrors
              .map((e) => Object.values(e.constraints || {}).join(', '))
              .join('; ');

            errorReport.push({
              row: rowNumber,
              reason: errorMessages,
              suggestion: this.getSuggestion(validationErrors),
            });
            continue;
          }

          // Validate dates logic
          const checkIn = new Date(checkInDate as string | Date);
          const checkOut = new Date(checkOutDate as string | Date);

          if (checkOut <= checkIn) {
            errorReport.push({
              row: rowNumber,
              reason: 'Data wymeldowania musi być późniejsza niż data zameldowania',
              suggestion: 'Popraw daty tak, aby wymeldowanie było po zameldowaniu',
            });
            continue;
          }

          // Process reservation according to business rules
          const status = reservationData.status as ReservationStatus;
          const existingReservation = await this.reservationsService.findByReservationId(
            reservationData.reservationId,
          );

          if (
            status === ReservationStatus.ANULOWANA ||
            status === ReservationStatus.ZREALIZOWANA
          ) {
            // Only update if exists, don't add new
            if (existingReservation) {
              await this.reservationsService.update(reservationData.reservationId, {
                guestName: reservationData.guestName,
                status,
                checkInDate: checkIn,
                checkOutDate: checkOut,
              });
            }
            // If doesn't exist - skip (don't add)
          } else {
            // For "oczekujaca" - add or update
            if (existingReservation) {
              await this.reservationsService.update(reservationData.reservationId, {
                guestName: reservationData.guestName,
                status,
                checkInDate: checkIn,
                checkOutDate: checkOut,
              });
            } else {
              await this.reservationsService.create({
                reservationId: reservationData.reservationId,
                guestName: reservationData.guestName,
                status,
                checkInDate: checkIn,
                checkOutDate: checkOut,
              });
            }
          }

          processedRows++;

          // Update progress every 100 rows
          if (processedRows % 100 === 0) {
            await this.tasksService.updateTaskStatus(taskId, TaskStatus.IN_PROGRESS, {
              processedRows,
            });
            this.websocketGateway.emitTaskUpdate(taskId, {
              status: TaskStatus.IN_PROGRESS,
              processedRows,
              totalRows,
            });
          }
        } catch (rowError) {
          this.logger.error(`Error processing row ${rowNumber}:`, rowError);
          errorReport.push({
            row: rowNumber,
            reason: `Błąd przetwarzania: ${(rowError as Error).message}`,
            suggestion: 'Sprawdź poprawność danych w wierszu',
          });
        }
      }

      // Complete the task
      await this.tasksService.updateTaskStatus(taskId, TaskStatus.COMPLETED, {
        errorReport,
        processedRows,
        totalRows,
      });

      this.websocketGateway.emitTaskUpdate(taskId, {
        status: TaskStatus.COMPLETED,
        processedRows,
        totalRows,
        errorCount: errorReport.length,
      });

      this.logger.log(
        `Task ${taskId} completed. Processed: ${processedRows}/${totalRows}, Errors: ${errorReport.length}`,
      );

      // Cleanup: delete processed file
      this.cleanupFile(filePath);
    } catch (error) {
      this.logger.error(`Task ${taskId} failed:`, error);

      await this.tasksService.updateTaskStatus(taskId, TaskStatus.FAILED, {
        errorReport,
        processedRows,
        totalRows,
        errorMessage: (error as Error).message,
      });

      this.websocketGateway.emitTaskUpdate(taskId, {
        status: TaskStatus.FAILED,
        errorMessage: (error as Error).message,
      });

      // Cleanup file even on failure
      this.cleanupFile(filePath);

      throw error;
    }
  }

  private cleanupFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        this.logger.log(`Cleaned up file: ${filePath}`);
      }
    } catch (error) {
      this.logger.warn(`Failed to cleanup file ${filePath}: ${(error as Error).message}`);
    }
  }

  private getSuggestion(errors: { property: string }[]): string {
    const suggestions: string[] = [];

    for (const error of errors) {
      if (error.property === 'reservationId') {
        suggestions.push('Podaj prawidłowe ID rezerwacji');
      }
      if (error.property === 'guestName') {
        suggestions.push('Podaj imię i nazwisko gościa');
      }
      if (error.property === 'status') {
        suggestions.push('Użyj jednego ze statusów: oczekujaca, zrealizowana, anulowana');
      }
      if (error.property === 'checkInDate') {
        suggestions.push('Użyj formatu daty YYYY-MM-DD dla daty zameldowania');
      }
      if (error.property === 'checkOutDate') {
        suggestions.push('Użyj formatu daty YYYY-MM-DD dla daty wymeldowania');
      }
    }

    return suggestions.join('. ') || 'Sprawdź poprawność danych';
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<JobData>, error: Error) {
    this.logger.error(`Job ${job.id} failed for task ${job.data.taskId}:`, error.message);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<JobData>) {
    this.logger.log(`Job ${job.id} completed for task ${job.data.taskId}`);
  }
}
