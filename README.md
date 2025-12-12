# Reservation Processor

Aplikacja backendowa w NestJS do przetwarzania plików XLSX z rezerwacjami i zarządzania zadaniami asynchronicznymi w kolejce.

## Wymagania

- Node.js 18+
- MongoDB 6+
- Redis 7+

Lub:
- Docker i Docker Compose

## Szybki start z Docker

```bash
# Uruchom wszystkie serwisy
docker-compose up -d

# Sprawdź logi
docker-compose logs -f app
```

Aplikacja będzie dostępna pod adresem: http://localhost:3000

## Instalacja lokalna

```bash
# Zainstaluj zależności
npm install

# Skopiuj plik konfiguracyjny
cp .env.example .env

# Uruchom w trybie deweloperskim
npm run start:dev

# Lub zbuduj i uruchom produkcyjnie
npm run build
npm run start:prod
```

## Konfiguracja

Zmienne środowiskowe (`.env`):

| Zmienna | Opis | Domyślna wartość |
|---------|------|------------------|
| `MONGODB_URI` | URI połączenia MongoDB | `mongodb://localhost:27017/reservations` |
| `REDIS_HOST` | Host Redis | `localhost` |
| `REDIS_PORT` | Port Redis | `6379` |
| `PORT` | Port aplikacji | `3000` |
| `CORS_ORIGIN` | Dozwolony origin dla CORS | `http://localhost:3000` |
| `API_KEY` | Klucz API (opcjonalny) | - |

## API Endpoints

### 1. Upload pliku z rezerwacjami

```http
POST /tasks/upload
Content-Type: multipart/form-data
X-API-Key: your-api-key (jeśli skonfigurowany)

file: [plik .xlsx]
```

**Odpowiedź:**
```json
{
  "taskId": "uuid-task-id",
  "message": "File uploaded successfully. Processing started."
}
```

### 2. Sprawdzenie statusu zadania

```http
GET /tasks/status/:taskId
X-API-Key: your-api-key (jeśli skonfigurowany)
```

**Odpowiedź:**
```json
{
  "taskId": "uuid-task-id",
  "status": "COMPLETED",
  "processedRows": 100,
  "totalRows": 105,
  "errorCount": 5,
  "createdAt": "2024-05-01T10:00:00.000Z",
  "completedAt": "2024-05-01T10:00:05.000Z"
}
```

**Statusy zadań:**
- `PENDING` - Oczekuje na przetworzenie
- `IN_PROGRESS` - W trakcie przetwarzania
- `COMPLETED` - Zakończone
- `FAILED` - Błąd przetwarzania

### 3. Pobranie raportu błędów

```http
GET /tasks/report/:taskId
X-API-Key: your-api-key (jeśli skonfigurowany)
```

**Odpowiedź:**
```json
{
  "taskId": "uuid-task-id",
  "errors": [
    {
      "row": 5,
      "reason": "Nieprawidłowy format daty",
      "suggestion": "Użyj formatu daty YYYY-MM-DD dla daty zameldowania"
    },
    {
      "row": 12,
      "reason": "Duplikat ID rezerwacji w pliku",
      "suggestion": "Usuń zduplikowany wiersz lub popraw ID rezerwacji"
    }
  ]
}
```

## Struktura pliku XLSX

| reservation_id | guest_name | status | check_in_date | check_out_date |
|----------------|------------|--------|---------------|----------------|
| 12345 | Jan Nowak | oczekujaca | 2024-05-01 | 2024-05-07 |
| 12346 | Anna Kowal | anulowana | 2024-06-10 | 2024-06-15 |
| 12347 | Adam Wiśniewski | zrealizowana | 2024-04-20 | 2024-04-27 |

**Dozwolone statusy:**
- `oczekujaca` - rezerwacja oczekująca
- `zrealizowana` - rezerwacja zrealizowana
- `anulowana` - rezerwacja anulowana

## Logika przetwarzania

1. **Status `oczekujaca`:** Dodaj nową rezerwację lub zaktualizuj istniejącą
2. **Status `anulowana` lub `zrealizowana`:**
   - Jeśli rezerwacja istnieje w bazie - zaktualizuj jej status
   - Jeśli nie istnieje - **nie dodawaj** jej do bazy

## WebSocket - podgląd statusu w czasie rzeczywistym

Połącz się z WebSocket i subskrybuj aktualizacje dla konkretnego zadania:

```javascript
const socket = io('http://localhost:3000');

// Subskrybuj aktualizacje dla zadania
socket.emit('subscribe', 'task-id');

// Nasłuchuj na aktualizacje
socket.on('taskUpdate', (data) => {
  console.log('Task update:', data);
  // { taskId, status, processedRows, totalRows, timestamp }
});

// Odsubskrybuj
socket.emit('unsubscribe', 'task-id');
```

## Testy

```bash
# Uruchom testy jednostkowe
npm test

# Uruchom testy z pokryciem kodu
npm run test:cov

# Uruchom testy w trybie watch
npm run test:watch
```

## Uwierzytelnianie API Key

Aby włączyć uwierzytelnianie, ustaw zmienną `API_KEY` w pliku `.env`:

```env
API_KEY=your-secret-api-key
```

Następnie dodawaj nagłówek do każdego żądania:

```http
X-API-Key: your-secret-api-key
```

## Struktura projektu

```
src/
├── common/
│   ├── decorators/     # Dekoratory (np. @Public)
│   ├── filters/        # Filtry wyjątków
│   └── guards/         # Guardy (API Key)
├── modules/
│   ├── tasks/          # Moduł zadań
│   │   ├── dto/        # DTO i walidacja
│   │   ├── processors/ # Procesor kolejki BullMQ
│   │   └── schemas/    # Schemat MongoDB Task
│   ├── reservations/   # Moduł rezerwacji
│   │   └── schemas/    # Schemat MongoDB Reservation
│   └── websocket/      # Moduł WebSocket
├── app.module.ts
└── main.ts
```

## Technologie

- **NestJS** - framework backendowy
- **MongoDB + Mongoose** - baza danych
- **BullMQ + Redis** - kolejka zadań asynchronicznych
- **class-validator + class-transformer** - walidacja danych
- **xlsx** - przetwarzanie plików Excel
- **Socket.io** - WebSocket dla statusów w czasie rzeczywistym
