const XLSX = require('xlsx');

const data = [
  ['reservation_id', 'guest_name', 'status', 'check_in_date', 'check_out_date'],
  [12345, 'Jan Nowak', 'oczekujaca', '2024-05-01', '2024-05-07'],
  [12346, 'Anna Kowal', 'anulowana', '2024-06-10', '2024-06-15'],
  [12347, 'Adam Wiśniewski', 'zrealizowana', '2024-04-20', '2024-04-27'],
  [12348, 'Maria Zielińska', 'oczekujaca', '2024-07-01', '2024-07-05'],
  [12349, 'Piotr Kowalski', 'oczekujaca', '2024-08-15', '2024-08-20'],
  // Invalid rows for testing error reports
  [12350, '', 'oczekujaca', '2024-09-01', '2024-09-05'], // Missing guest name
  [12351, 'Test Guest', 'nieprawidlowy', '2024-09-01', '2024-09-05'], // Invalid status
  [12352, 'Test Guest 2', 'oczekujaca', 'invalid-date', '2024-09-05'], // Invalid date
  [12345, 'Duplicate Jan', 'oczekujaca', '2024-10-01', '2024-10-05'], // Duplicate ID
];

const worksheet = XLSX.utils.aoa_to_sheet(data);
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, 'Reservations');

XLSX.writeFile(workbook, 'sample-reservations.xlsx');
console.log('Sample XLSX file created: sample-reservations.xlsx');
