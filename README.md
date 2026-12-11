# MeetingHub

MeetingHub is a meeting room booking application built for the DigitalHub Full Stack Developer assessment. Employees can view rooms and daily schedules, find a room for a time slot, create a booking, and cancel it. Booking creation checks for conflicts, including when another user books a room after a search.

## Implemented features

- Five seeded rooms with capacity and floor details; no room management screen.
- Cairo-local daily schedules, ordered by start time, with open-period hints.
- Booking creation with server and client validation, conflict feedback, and cancellation after confirmation.
- Optional available-room search by time slot and minimum capacity. Search results are informational; selecting a room prefills the booking date and times.
- Optional booking-rule tests, including overlap, boundaries, timezones, cancellation, and concurrent requests.

## Stack and prerequisites

| Part | Version / requirement |
| --- | --- |
| Backend | ASP.NET Core Web API targeting .NET 9; verified with SDK 9.0.304 |
| Data | EF Core SQLite and Design 9.0.23; SQLite database created locally |
| Frontend | Angular 21.2.27 LTS, Angular CLI 21.2.33, TypeScript 5.9.3, standalone components, reactive forms, SCSS |
| Tests | xUnit for the API; Karma and ChromeHeadless for Angular |

Install the .NET 9 SDK, Node.js compatible with Angular 21 (for example, Node 22.20.0), npm, and Git. Chrome is required for frontend tests. Keep ports **7046** and **4200** free. Angular's [compatibility table](https://angular.dev/reference/versions) lists the supported Node.js, TypeScript, and RxJS ranges.

## Run locally

Clone this repository, then run from its root:

```sh
dotnet restore backend/MeetingRoomBooking.sln
dotnet run --project backend/MeetingRoomBooking.Api --launch-profile https
```

The API starts at `https://localhost:7046`; Swagger UI is at **https://localhost:7046/swagger** in Development. On first start, EF Core applies the tracked migration, creates `backend/MeetingRoomBooking.Api/meeting-room-booking.db`, and seeds five rooms. The database and SQLite sidecar files are ignored by Git. If your browser rejects the development certificate, run `dotnet dev-certs https --trust` and reopen the API URL.

In a second terminal:

```sh
cd frontend
npm ci
npm start
```

Open **http://localhost:4200**. The development frontend calls `https://localhost:7046/api`; CORS allows `http://localhost:4200`. For a separate deployed origin, update `Cors:AllowedOrigins` in API configuration. The production frontend uses the relative `/api` base URL, so deployment must route that path to the API, or set `frontend/src/environments/environment.ts` and rebuild. Browser environment files must not contain secrets.

## API

| Method | Endpoint | Success |
| --- | --- | --- |
| GET | `/api/rooms` | `200` room list |
| GET | `/api/rooms/{id}/bookings?date=yyyy-MM-dd` | `200` bookings for that Cairo date |
| POST | `/api/bookings` | `201` created booking |
| DELETE | `/api/bookings/{id}` | `204` canceled booking |
| GET | `/api/rooms/available?startTime=...&endTime=...&minCapacity=...` | `200` matching rooms, possibly `[]` |

Example booking request (use a future date):

```json
{
  "roomId": 1,
  "title": "Planning meeting",
  "bookedBy": "alex@example.com",
  "startTime": "2030-06-15T10:00:00+03:00",
  "endTime": "2030-06-15T11:00:00+03:00"
}
```

Example search for a room with at least 20 seats at the same time:

```http
GET /api/rooms/available?startTime=2030-06-15T07%3A00%3A00Z&endTime=2030-06-15T08%3A00%3A00Z&minCapacity=20
```

With the seed data and no bookings, the search returns `[{"id":5,"name":"Conference Room","capacity":20,"floor":3}]`. Timestamps require `Z` or an explicit numeric UTC offset. The API returns UTC timestamps. Invalid input and booking rules return `400` ProblemDetails, missing rooms or bookings return `404`, overlapping bookings return `409`, and unexpected errors return `500` without internal exception details.

## Booking rules and time

The business timezone is **Africa/Cairo**, including its daylight saving rules. The backend stores UTC; the frontend uses `Intl` to display Cairo times and convert selected Cairo times to explicit UTC timestamps without assuming the browser's timezone. The schedule date is a Cairo calendar date. Timezone calculations depend on current operating system and browser timezone data.

- Start time cannot be in the past; end time must be later than start time.
- Both times must be on the same Cairo calendar day, within **08:00–20:00** inclusive.
- Duration may be at most **four hours** inclusive.
- Bookings in the same room cannot overlap: `existing.StartTime < requested.EndTime && existing.EndTime > requested.StartTime`. Back-to-back bookings and simultaneous bookings in different rooms are allowed.
- Room ID must exist; title and booked-by value must be nonblank. `BookedBy` accepts a name or email address. Maximum lengths are 200 and 254 characters.
- Available-room searches require a positive integer minimum capacity and use the same time rules. Search does not reserve a room; creation always checks availability again.

## Architecture and database

`backend/MeetingRoomBooking.Api` uses thin controllers, request/response DTOs, scoped services, dependency injection, and EF Core `ApplicationDbContext` directly. Read queries use `AsNoTracking`, async EF operations, and server-side projection. The availability query filters rooms and overlapping bookings in SQL. A singleton `SemaphoreSlim` protects booking creation and deletion in one API process; creation checks overlap and inserts inside a SQLite transaction. The xUnit project uses separate temporary SQLite databases.

`frontend/src/app` keeps typed API calls in `core/services`, pages in `features/rooms`, booking components in `features/bookings`, and shared Cairo utilities and validators in `shared`. The routes are `/` (rooms), `/rooms/available` (search), and `/rooms/:id` (schedule). Input changes invalidate stale search results, and the schedule ignores older responses when its room or date changes.

## Verification

From the repository root, run `dotnet build backend/MeetingRoomBooking.sln`, `dotnet test backend/MeetingRoomBooking.sln`, and `dotnet list backend/MeetingRoomBooking.sln package --vulnerable --include-transitive`. From `frontend`, run `npm run build -- --configuration development`, `npm run build -- --configuration production`, `npm test -- --watch=false --browsers=ChromeHeadless`, `npm audit`, and `npm audit --omit=dev`.

On 2026-12-11, a fresh clone restored and built both projects, ran backend and frontend tests successfully, created and seeded the SQLite database on API start, and served Angular and Swagger. A Chrome run against that clone verified room listing, schedules, creation, conflict feedback, back-to-back bookings, cancellation, availability search, prefill, and booking through search. The browser test used the documented development ports and a trusted local certificate.

## Screenshots

![Rooms page](docs/screenshots/rooms.png)

![Daily room schedule](docs/screenshots/schedule.png)

![Available-room search results](docs/screenshots/availability-results.png)

More views: [mobile schedule](docs/screenshots/mobile-schedule.png), [prefilled booking](docs/screenshots/availability-prefill.png), and [mobile search](docs/screenshots/availability-mobile.png).

## Limitations and future improvements

- Availability and open-period hints reflect the last query; another user can take a slot before submission. The API handles this with `409`.
- The write lock coordinates one API process. Multi-instance deployment would need a shared concurrency strategy. Production deployments should apply migrations in a coordinated release rather than at startup.
- [.NET 9 support ended in November 2026](https://learn.microsoft.com/en-us/dotnet/core/releases-and-support). The assessment implementation remains on the agreed version. [Angular 21 is in LTS until approximately June 2027](https://angular.dev/reference/releases). Moving to supported framework versions is a future maintenance task.
- On 2026-12-11, the networked `npm audit` reported **19 development-dependency findings** (18 moderate, one high in `tar` through Angular CLI); `npm audit --omit=dev` reported **zero production-dependency findings**. `tar` needs a new major version while the selected CLI dependency requests version 7, and npm's non-force fix dry run changed no packages. The NuGet direct and transitive check found **zero known vulnerabilities** from configured sources. Review these findings when a compatible framework update is approved.
- Docker Compose is an optional assessment extra that has **not** been implemented. It could be considered for a later deployment workflow; it is not needed to run this repository locally.
