# MeetingHub frontend

Angular 21.2.27 application for the Meeting Room Booking System. Angular CLI is 21.2.33.

Run `npm ci`, then `npm start` and open `http://localhost:4200`. Start the .NET API with its HTTPS launch profile first. The development API URL is `https://localhost:7046/api`; the production build uses `/api`. See the [root README](../README.md) for API setup, routes, timezone behavior, and deployment assumptions.

Run `npm run build -- --configuration development` or `npm run build -- --configuration production` to build. Run `npm test -- --watch=false --browsers=ChromeHeadless` to execute the Karma tests with Chrome installed.
