# Meeting Room Booking System

A full stack meeting room booking system built with ASP.NET Core Web API (.NET 9), Entity Framework Core 9, SQLite, and Angular 21.2.27.

Angular 21 is the current officially supported LTS release. It replaces Angular 20.3.4, which has reached the end of support. The frontend uses Angular CLI 21.2.33 and keeps all Angular framework packages on 21.2.27.

The `backend` directory contains the API and xUnit tests. The `frontend` directory contains the Angular application.

## Local development

Run the API with `dotnet run --project backend/MeetingRoomBooking.Api --launch-profile https`. Swagger UI is available at `https://localhost:7046/swagger` in Development. Run the Angular app from `frontend` with `npm start`; it serves `http://localhost:4200`.

The API reads permitted browser origins from `Cors:AllowedOrigins` in application configuration. Override this setting with the deployed frontend origin when hosting the frontend separately. The Angular development build uses `https://localhost:7046/api` as its API base URL. The production build uses the relative `/api` path; deploy the API behind that path, or set the production URL in `frontend/src/environments/environment.ts` and rebuild the frontend. Future HTTP services should append paths such as `/rooms` and `/bookings`. Angular environment values are included in the browser bundle, so do not put secrets there.

## Database and time

The API stores its SQLite database file in the API content root, independently of the shell's current directory. It applies EF Core migrations at startup and seeds five static rooms. No bookings are seeded. Database files and SQLite sidecar files are ignored by Git.

Booking timestamps must be UTC `DateTime` values when assigned. EF Core's built-in binary conversion stores their ticks and `DateTimeKind` in SQLite integer columns and restores UTC on read. This preserves time semantics but makes raw database values less readable. `Africa/Cairo` is the business timezone for future user-facing conversion and working-hours rules; those conversions and rules are not part of this setup.

Automatic startup migrations simplify local development, but production deployments should review and apply migrations separately when coordinated rollout, restricted schema permissions, or recovery planning matter. A failed migration prevents API startup, and an interrupted SQLite migration can leave a migration lock that requires intervention.
