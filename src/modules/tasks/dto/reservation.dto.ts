import { IsString, IsNotEmpty, IsEnum, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';
import { ReservationStatus } from '../../reservations/schemas/reservation.schema';

export class ReservationDto {
  @IsString()
  @IsNotEmpty({ message: 'Brak ID rezerwacji' })
  reservationId: string;

  @IsString()
  @IsNotEmpty({ message: 'Brak nazwy gościa' })
  guestName: string;

  @IsEnum(ReservationStatus, { message: 'Nieprawidłowy status rezerwacji' })
  @Transform(({ value }) => value?.toLowerCase?.())
  status: ReservationStatus;

  @IsDateString({}, { message: 'Nieprawidłowy format daty zameldowania' })
  checkInDate: string;

  @IsDateString({}, { message: 'Nieprawidłowy format daty wymeldowania' })
  checkOutDate: string;
}
