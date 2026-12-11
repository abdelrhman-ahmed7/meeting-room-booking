using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using MeetingRoomBooking.Api.DTOs;

namespace MeetingRoomBooking.Tests;

public class BookingApiTests
{
    private const string MorningStart = "2026-06-15T10:00:00+03:00";
    private const string MorningEnd = "2026-06-15T11:00:00+03:00";

    [Fact]
    public async Task GetRooms_ReturnsSeededRooms()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await client.GetAsync("/api/rooms");
        var rooms = await response.Content.ReadFromJsonAsync<List<RoomResponseDto>>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(rooms);
        Assert.Equal(5, rooms.Count);
        Assert.Equal("Meeting Room A", rooms[0].Name);
        Assert.Equal("Conference Room", rooms[4].Name);
    }

    [Theory]
    [InlineData("2026-06-15T10:00:00+03:00", "2026-06-15T11:00:00+03:00")]
    [InlineData("2026-06-15T09:30:00+03:00", "2026-06-15T10:30:00+03:00")]
    [InlineData("2026-06-15T10:30:00+03:00", "2026-06-15T11:30:00+03:00")]
    [InlineData("2026-06-15T10:15:00+03:00", "2026-06-15T10:45:00+03:00")]
    [InlineData("2026-06-15T09:30:00+03:00", "2026-06-15T11:30:00+03:00")]
    public async Task OverlappingBookings_ReturnConflict(string start, string end)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();
        Assert.Equal(HttpStatusCode.Created, (await Post(client, MorningStart, MorningEnd)).StatusCode);

        var response = await Post(client, start, end);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains("already booked", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task BackToBackBookingsAndSeparateRooms_Succeed()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        Assert.Equal(HttpStatusCode.Created, (await Post(client, MorningStart, MorningEnd)).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, MorningEnd, "2026-06-15T12:00:00+03:00")).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, MorningStart, MorningEnd, roomId: 2)).StatusCode);
    }

    [Theory]
    [InlineData("2026-06-15T11:00:00+03:00", "2026-06-15T10:00:00+03:00", "greater")]
    [InlineData("2026-06-15T10:00:00+03:00", "2026-06-15T10:00:00+03:00", "greater")]
    [InlineData("2025-12-31T10:00:00+02:00", "2025-12-31T11:00:00+02:00", "past")]
    [InlineData("2026-06-15T07:59:00+03:00", "2026-06-15T09:00:00+03:00", "08:00")]
    [InlineData("2026-06-15T19:00:00+03:00", "2026-06-15T20:01:00+03:00", "20:00")]
    [InlineData("2026-06-15T19:00:00+03:00", "2026-06-16T08:00:00+03:00", "same")]
    [InlineData("2026-06-15T08:00:00+03:00", "2026-06-15T12:00:01+03:00", "four hours")]
    public async Task InvalidBookingRules_ReturnBadRequest(string start, string end, string message)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Post(client, start, end);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(message, await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task WorkingHourAndDurationBoundaries_AreInclusive()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, "2026-06-15T08:00:00+03:00", "2026-06-15T12:00:00+03:00")).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, "2026-06-15T16:00:00+03:00", "2026-06-15T20:00:00+03:00")).StatusCode);
    }

    [Theory]
    [InlineData(0, "Meeting", "Alex", MorningStart, MorningEnd, "RoomId")]
    [InlineData(1, null, "Alex", MorningStart, MorningEnd, "Title")]
    [InlineData(1, "   ", "Alex", MorningStart, MorningEnd, "Title")]
    [InlineData(1, "Meeting", null, MorningStart, MorningEnd, "BookedBy")]
    [InlineData(1, "Meeting", "   ", MorningStart, MorningEnd, "BookedBy")]
    [InlineData(1, "Meeting", "Alex", "2026-06-15T10:00:00", MorningEnd, "StartTime")]
    [InlineData(1, "Meeting", "Alex", MorningStart, "bad", "EndTime")]
    public async Task InvalidInput_ReturnsBadRequest(
        int roomId, string? title, string? bookedBy, string? start, string? end, string message)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Post(client, start, end, roomId, title, bookedBy);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(message, await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task MaximumStringLengths_AreValidated()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var longTitle = await Post(client, MorningStart, MorningEnd, title: new string('T', 201));
        var longBookedBy = await Post(client, MorningStart, MorningEnd, bookedBy: new string('B', 255));
        var email = await Post(client, MorningStart, MorningEnd, bookedBy: "alex@example.com");
        var exactLimits = await Post(client, MorningStart, MorningEnd, roomId: 2,
            title: new string('T', 200), bookedBy: new string('B', 254));

        Assert.Equal(HttpStatusCode.BadRequest, longTitle.StatusCode);
        Assert.Contains("200", await longTitle.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.BadRequest, longBookedBy.StatusCode);
        Assert.Contains("254", await longBookedBy.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.Created, email.StatusCode);
        Assert.Equal(HttpStatusCode.Created, exactLimits.StatusCode);
    }

    [Fact]
    public async Task NonexistentRooms_ReturnNotFound()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var create = await Post(client, MorningStart, MorningEnd, roomId: 999);
        var schedule = await client.GetAsync("/api/rooms/999/bookings?date=2026-06-15");

        Assert.Equal(HttpStatusCode.NotFound, create.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, schedule.StatusCode);
        Assert.Contains("Room 999", await schedule.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("/api/rooms/1/bookings")]
    [InlineData("/api/rooms/1/bookings?date=bad")]
    [InlineData("/api/rooms/1/bookings?date=2026-02-30")]
    [InlineData("/api/rooms/0/bookings?date=2026-06-15")]
    public async Task InvalidScheduleRequest_ReturnsBadRequest(string url)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("detail", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task DailySchedule_FiltersAndOrdersByUtcStartTime()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, "2026-06-15T12:00:00+03:00", "2026-06-15T13:00:00+03:00")).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, "2026-06-15T09:00:00+03:00", "2026-06-15T10:00:00+03:00")).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await Post(client, "2026-06-16T10:00:00+03:00", "2026-06-16T11:00:00+03:00")).StatusCode);

        var schedule = await client.GetFromJsonAsync<List<BookingResponseDto>>(
            "/api/rooms/1/bookings?date=2026-06-15");
        var nextDay = await client.GetFromJsonAsync<List<BookingResponseDto>>(
            "/api/rooms/1/bookings?date=2026-06-16");

        Assert.NotNull(schedule);
        Assert.Equal(2, schedule.Count);
        Assert.Equal(new DateTime(2026, 6, 15, 6, 0, 0, DateTimeKind.Utc), schedule[0].StartTime);
        Assert.Equal(new DateTime(2026, 6, 15, 9, 0, 0, DateTimeKind.Utc), schedule[1].StartTime);
        Assert.All(schedule, booking => Assert.Equal(DateTimeKind.Utc, booking.StartTime.Kind));
        Assert.NotNull(nextDay);
        Assert.Single(nextDay);
    }

    [Fact]
    public async Task OffsetTimestamps_AreNormalizedToUtcInResponse()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Post(client,
            "2026-06-15T07:00:00+02:00", "2026-06-15T08:00:00+02:00");
        var booking = await response.Content.ReadFromJsonAsync<BookingResponseDto>();
        var json = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotNull(booking);
        Assert.Equal(new DateTime(2026, 6, 15, 5, 0, 0, DateTimeKind.Utc), booking.StartTime);
        Assert.Equal(DateTimeKind.Utc, booking.EndTime.Kind);
        Assert.Contains("2026-06-15T05:00:00Z", json);
    }

    [Fact]
    public async Task ZuluTimestamps_AreAcceptedAndReturnedAsUtc()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Post(client,
            "2026-06-15T05:00:00Z", "2026-06-15T06:00:00Z");
        var booking = await response.Content.ReadFromJsonAsync<BookingResponseDto>();

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotNull(booking);
        Assert.Equal(DateTimeKind.Utc, booking.StartTime.Kind);
        Assert.Equal(new DateTime(2026, 6, 15, 5, 0, 0, DateTimeKind.Utc), booking.StartTime);
    }

    [Fact]
    public async Task MissingJsonBody_ReturnsProblemDetails()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        using var content = new StringContent("", Encoding.UTF8, "application/json");
        var response = await client.PostAsync("/api/bookings", content);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("body is required", body);
    }

    [Fact]
    public async Task MissingBodyAndContentType_ReturnsBadRequest()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await client.PostAsync("/api/bookings", null);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("body is required", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task ConcurrentOverlappingRequests_OnlyOneSucceeds()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var responses = await Task.WhenAll(
            Post(client, MorningStart, MorningEnd),
            Post(client, MorningStart, MorningEnd));
        var schedule = await client.GetFromJsonAsync<List<BookingResponseDto>>(
            "/api/rooms/1/bookings?date=2026-06-15");

        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Created);
        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Conflict);
        Assert.NotNull(schedule);
        Assert.Single(schedule);
    }

    [Fact]
    public async Task Cancellation_RemovesBookingAndReleasesSlot()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var created = await Post(client, MorningStart, MorningEnd);
        var booking = await created.Content.ReadFromJsonAsync<BookingResponseDto>();
        Assert.NotNull(booking);

        var deleted = await client.DeleteAsync($"/api/bookings/{booking.Id}");
        var missing = await client.DeleteAsync($"/api/bookings/{booking.Id}");
        var rebooked = await Post(client, MorningStart, MorningEnd);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Contains("not found", await missing.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.Created, rebooked.StatusCode);
    }

    [Fact]
    public async Task ProblemDetails_HidesUnexpectedExceptionDetails()
    {
        using var factory = new BookingApiFixture(throwOnRoomRead: true);
        using var client = factory.CreateHttpsClient();

        var response = await client.GetAsync("/api/rooms");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Contains("An unexpected error occurred", body);
        Assert.DoesNotContain("Sensitive internal test message", body);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    public async Task UnexpectedArgumentOrKeyNotFoundException_DoesNotExposeDetails(int minCapacity)
    {
        using var factory = new BookingApiFixture(throwOnRoomRead: true);
        using var client = factory.CreateHttpsClient();

        var response = await client.GetAsync(
            "/api/rooms/available?startTime=2030-06-15T07%3A00%3A00Z" +
            $"&endTime=2030-06-15T08%3A00%3A00Z&minCapacity={minCapacity}");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Contains("An unexpected error occurred", body);
        Assert.DoesNotContain("Sensitive internal test message", body);
    }

    [Fact]
    public async Task SwaggerAndCors_AreAvailableInDevelopment()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var swagger = await client.GetAsync("/swagger/index.html");
        var openApi = await client.GetAsync("/openapi/v1.json");
        using var preflight = new HttpRequestMessage(HttpMethod.Options, "/api/bookings");
        preflight.Headers.Add("Origin", "http://localhost:4200");
        preflight.Headers.Add("Access-Control-Request-Method", "POST");
        var cors = await client.SendAsync(preflight);
        using var disallowedPreflight = new HttpRequestMessage(HttpMethod.Options, "/api/bookings");
        disallowedPreflight.Headers.Add("Origin", "http://example.com");
        disallowedPreflight.Headers.Add("Access-Control-Request-Method", "POST");
        var disallowedCors = await client.SendAsync(disallowedPreflight);
        using var document = JsonDocument.Parse(await openApi.Content.ReadAsStringAsync());
        var paths = document.RootElement.GetProperty("paths");

        Assert.Equal(HttpStatusCode.OK, swagger.StatusCode);
        Assert.Equal(HttpStatusCode.OK, openApi.StatusCode);
        Assert.True(paths.GetProperty("/api/rooms").TryGetProperty("get", out _));
        Assert.True(paths.GetProperty("/api/rooms/{id}/bookings").TryGetProperty("get", out _));
        Assert.True(paths.GetProperty("/api/bookings").TryGetProperty("post", out _));
        Assert.True(paths.GetProperty("/api/bookings/{id}").TryGetProperty("delete", out _));
        Assert.Equal(HttpStatusCode.NoContent, cors.StatusCode);
        Assert.Equal("http://localhost:4200",
            cors.Headers.GetValues("Access-Control-Allow-Origin").Single());
        Assert.False(disallowedCors.Headers.Contains("Access-Control-Allow-Origin"));
    }

    private static Task<HttpResponseMessage> Post(
        HttpClient client, string? start, string? end, int roomId = 1,
        string? title = "Project meeting", string? bookedBy = "Alex") =>
        client.PostAsJsonAsync("/api/bookings", new CreateBookingRequestDto
        {
            RoomId = roomId,
            Title = title,
            BookedBy = bookedBy,
            StartTime = start,
            EndTime = end
        });
}
