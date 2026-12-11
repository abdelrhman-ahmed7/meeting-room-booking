# Meeting Room Booking System

A full stack meeting room booking system built with ASP.NET Core Web API (.NET 9), Entity Framework Core 9, SQLite, and Angular 21.2.27.

Angular 21 is the current officially supported LTS release. It replaces Angular 20.3.4, which has reached the end of support. The frontend uses Angular CLI 21.2.33 and keeps all Angular framework packages on 21.2.27.

The `backend` directory contains the API and xUnit tests. The `frontend` directory contains the Angular application.

## Local development

From a clean checkout, run `dotnet restore backend/MeetingRoomBooking.sln`, then `dotnet run --project backend/MeetingRoomBooking.Api --launch-profile https`. Swagger UI is available at `https://localhost:7046/swagger` in Development. The API creates and seeds its local SQLite database on first start. Trust the local ASP.NET Core HTTPS development certificate with `dotnet dev-certs https --trust` if your browser reports a certificate error.

In a second terminal, run `npm ci` and `npm start` from `frontend`. MeetingHub serves at `http://localhost:4200`. The Angular app requires the API to be running for its rooms and schedules. Build with `npm run build -- --configuration production`; run the frontend tests with `npm test -- --watch=false --browsers=ChromeHeadless` (Chrome must be installed). Run backend tests with `dotnet test backend/MeetingRoomBooking.sln`.

The API reads permitted browser origins from `Cors:AllowedOrigins` in application configuration. Override this setting with the deployed frontend origin when hosting the frontend separately. The Angular development build uses `https://localhost:7046/api` as its API base URL. The production build uses the relative `/api` path; deploy the API behind that path, or set the production URL in `frontend/src/environments/environment.ts` and rebuild the frontend. Angular HTTP services append paths such as `/rooms` and `/bookings`. Angular environment values are included in the browser bundle, so do not put secrets there.

## Frontend

MeetingHub uses Angular standalone components, the router, strict TypeScript, reactive forms, and SCSS. The `/` route lists rooms from the API. `/rooms/available` searches for rooms by Cairo meeting date, time range, and minimum capacity. `/rooms/:id` shows a room's daily schedule, open periods within working hours, and a booking form. The selected date defaults to the current date in Africa/Cairo; Previous, Next, and Today controls change the schedule date. A search result opens that room's schedule on the chosen date and prefills only the start and end times. The user supplies the title and booked-by value before creating a booking. The form validates inputs before sending a request, while the API remains authoritative for all booking rules and availability. A `409` conflict preserves entered values and refreshes the schedule. Cancellation requires confirmation and refreshes the schedule; a `404` cancellation response is shown as an already-cancelled booking.

The frontend keeps API calls in `core/services`, request and response types in `core/models`, pages in `features/rooms`, and booking UI in `features/bookings`. It uses the existing `API_BASE_URL` injection token so components contain no endpoint URLs. Cairo date and time conversion lives in `shared/validators/cairo-date-time.ts`. It uses the browser's `Intl` timezone data for `Africa/Cairo`, including daylight saving changes, rather than the browser's local timezone or a fixed UTC offset. The conversion utility adds no timezone package. Schedule dates and form times are Cairo local values; booking requests contain explicit UTC `Z` timestamps, and responses are displayed in Cairo time. Browser timezone data should be kept current when Cairo rules change.

Open-period chips are advisory and are calculated from the loaded daily schedule. Another user may book a slot before submission, so the API's overlap check and `409` response remain decisive. The UI has loading, empty, retry, success, validation, and error states. It does not offer booking editing or authentication.

Available-room results are also advisory. Changing search inputs clears old results, and responses from older requests are ignored. The search uses the same Cairo conversion and time validation as the booking form. Navigation passes the selected date and times as URL query parameters; no booking is created until the user completes and submits the form.

Screenshots from a local browser verification run: [rooms](docs/screenshots/rooms.png), [schedule](docs/screenshots/schedule.png), and [mobile schedule](docs/screenshots/mobile-schedule.png). The example bookings in the screenshots were created in an isolated test database.

Availability flow screenshots: [search results](docs/screenshots/availability-results.png), [prefilled booking form](docs/screenshots/availability-prefill.png), and [mobile search](docs/screenshots/availability-mobile.png). These also use an isolated test database.

## Database and time

The API stores its SQLite database file in the API content root, independently of the shell's current directory. It applies EF Core migrations at startup and seeds five static rooms. No bookings are seeded. Database files and SQLite sidecar files are ignored by Git.

Booking timestamps are stored and returned as UTC. EF Core's built-in binary conversion stores their ticks and `DateTimeKind` in SQLite integer columns and restores UTC on read. This preserves time semantics and supports indexed time comparisons, but makes raw database values less readable. `Africa/Cairo` is the business timezone for daily schedules and booking rules. The API resolves the IANA timezone ID on Linux and modern Windows, with a Windows ID fallback. Timezone rules depend on the host operating system's timezone data.

Automatic startup migrations simplify local development, but production deployments should review and apply migrations separately when coordinated rollout, restricted schema permissions, or recovery planning matter. A failed migration prevents API startup, and an interrupted SQLite migration can leave a migration lock that requires intervention.

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/rooms` | `200` with all rooms |
| GET | `/api/rooms/available?startTime=...&endTime=...&minCapacity=...` | `200` with matching rooms, or an empty array |
| GET | `/api/rooms/{id}/bookings?date=yyyy-MM-dd` | `200` with that room's bookings on the Cairo calendar date, ordered by start time |
| POST | `/api/bookings` | `201` with the created booking |
| DELETE | `/api/bookings/{id}` | `204` after hard deletion |

For example, search for rooms with at least six seats from 10:00 to 11:00 Cairo time on a future summer date:

```http
GET /api/rooms/available?startTime=2030-06-15T07%3A00%3A00Z&endTime=2030-06-15T08%3A00%3A00Z&minCapacity=6
```

With only the five seeded rooms and no bookings, the response is:

```json
[
  { "id": 2, "name": "Meeting Room B", "capacity": 6, "floor": 1 },
  { "id": 3, "name": "Meeting Room C", "capacity": 10, "floor": 2 },
  { "id": 4, "name": "Meeting Room D", "capacity": 15, "floor": 2 },
  { "id": 5, "name": "Conference Room", "capacity": 20, "floor": 3 }
]
```

The endpoint requires a positive integer `minCapacity` and explicit-offset ISO 8601 timestamps. It applies the same future, same Cairo day, 08:00–20:00, positive-duration, and four-hour rules as booking creation. The database filters capacity and excludes rooms with a booking where `existing.StartTime < requested.EndTime && existing.EndTime > requested.StartTime`; therefore adjacent bookings remain available. Results are ordered by room ID. Invalid input returns `400` ProblemDetails. Search does not reserve a room, and `POST /api/bookings` still performs the authoritative overlap and concurrency checks.

Create a booking with a JSON body such as:

```json
{
  "roomId": 1,
  "title": "Planning meeting",
  "bookedBy": "alex@example.com",
  "startTime": "2030-06-15T10:00:00+03:00",
  "endTime": "2030-06-15T11:00:00+03:00"
}
```

Use a future date when trying the example. `bookedBy` may be a name or an email address. Timestamps require an ISO 8601 `Z` or numeric UTC offset; responses use UTC `Z` timestamps. Ambiguous timestamps without an offset are rejected. Schedule dates use `yyyy-MM-dd` in `Africa/Cairo`, and the API converts local day boundaries to UTC before querying.

Bookings must start in the future, have a positive duration no longer than four hours, stay within one Cairo calendar day, and fall between 08:00 and 20:00 Cairo time, inclusive. Room ID must be positive and refer to an existing room. Title and booked-by values cannot be blank and are limited to 200 and 254 characters. Overlap in the same room returns `409`; back-to-back bookings and simultaneous bookings in separate rooms are allowed. Invalid input or rules return `400`, missing rooms or bookings return `404`, and unexpected errors return a `500` ProblemDetails response without exception details.

A singleton write lock serializes booking creation and deletion within one API process. Creation also checks for overlap and inserts within a SQLite transaction. The process lock does not coordinate separate API instances; SQLite serializes writers, but multi-instance deployments still need cross-instance concurrency verification and handling for lock timeouts. Run the API as one instance for this assessment. SQLite does not enforce configured maximum string lengths, so the API validates them before saving.

## Verification and remaining limitations

Run `dotnet build backend/MeetingRoomBooking.sln` and `dotnet test backend/MeetingRoomBooking.sln` from the repository root. From `frontend`, run `npm run build -- --configuration development`, `npm run build -- --configuration production`, and `npm test -- --watch=false --browsers=ChromeHeadless`. On 2026-12-11, the availability milestone passed 67 backend tests and 33 frontend tests; both Angular builds and the backend build passed. A real Chrome run against a separate temporary SQLite database passed 29 availability and booking-flow checks, including conflict and cancellation behavior and 390 px and 768 px layouts.

Availability is a point-in-time view; another request can book a returned room before the user submits. The API handles that case with `409`. The application is designed for one API instance for this assessment, as described above. Docker Compose is outside the current scope and could be considered as a future deployment enhancement.
