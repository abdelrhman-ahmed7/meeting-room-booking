using System.Net;
using System.Net.Http.Json;
using MeetingRoomBooking.Api.DTOs;

namespace MeetingRoomBooking.Tests;

public class AvailableRoomsApiTests
{
    private const string Start = "2026-06-15T10:00:00+03:00";
    private const string End = "2026-06-15T11:00:00+03:00";

    [Theory]
    [InlineData(4, new[] { 1, 2, 3, 4, 5 })]
    [InlineData(6, new[] { 2, 3, 4, 5 })]
    [InlineData(20, new[] { 5 })]
    [InlineData(21, new int[0])]
    public async Task CapacityFilter_IncludesExactBoundaryAndReturnsOrderedRooms(
        int minCapacity, int[] expectedIds)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Search(client, Start, End, minCapacity);
        var rooms = await response.Content.ReadFromJsonAsync<List<RoomResponseDto>>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(rooms);
        Assert.Equal(expectedIds, rooms.Select(room => room.Id));
        Assert.All(rooms, room => Assert.True(room.Capacity >= minCapacity));
    }

    [Theory]
    [InlineData("2026-06-15T10:00:00+03:00", "2026-06-15T11:00:00+03:00")]
    [InlineData("2026-06-15T09:30:00+03:00", "2026-06-15T10:30:00+03:00")]
    [InlineData("2026-06-15T10:30:00+03:00", "2026-06-15T11:30:00+03:00")]
    [InlineData("2026-06-15T10:15:00+03:00", "2026-06-15T10:45:00+03:00")]
    [InlineData("2026-06-15T09:30:00+03:00", "2026-06-15T11:30:00+03:00")]
    public async Task OverlappingBooking_ExcludesOnlyItsRoom(string start, string end)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();
        Assert.Equal(HttpStatusCode.Created, (await Book(client, Start, End)).StatusCode);

        var response = await Search(client, start, end, 4);
        var rooms = await response.Content.ReadFromJsonAsync<List<RoomResponseDto>>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new[] { 2, 3, 4, 5 }, rooms!.Select(room => room.Id));
    }

    [Fact]
    public async Task BackToBackAndOtherRoomBookings_RemainAvailable()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();
        Assert.Equal(HttpStatusCode.Created, (await Book(client, Start, End)).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await Book(client, Start, End, roomId: 2)).StatusCode);

        var before = await (await Search(client,
            "2026-06-15T09:00:00+03:00", Start, 4))
            .Content.ReadFromJsonAsync<List<RoomResponseDto>>();
        var after = await (await Search(client,
            End, "2026-06-15T12:00:00+03:00", 4))
            .Content.ReadFromJsonAsync<List<RoomResponseDto>>();
        var during = await (await Search(client, Start, End, 4))
            .Content.ReadFromJsonAsync<List<RoomResponseDto>>();

        Assert.Equal(new[] { 1, 2, 3, 4, 5 }, before!.Select(room => room.Id));
        Assert.Equal(new[] { 1, 2, 3, 4, 5 }, after!.Select(room => room.Id));
        Assert.Equal(new[] { 3, 4, 5 }, during!.Select(room => room.Id));
    }

    [Theory]
    [InlineData(null, End, 4, "StartTime")]
    [InlineData(Start, null, 4, "EndTime")]
    [InlineData("2026-06-15T10:00:00", End, 4, "StartTime")]
    [InlineData("invalid", End, 4, "StartTime")]
    [InlineData(Start, End, null, "MinCapacity")]
    [InlineData(Start, End, 0, "MinCapacity")]
    [InlineData(Start, End, -1, "MinCapacity")]
    [InlineData("2025-12-31T10:00:00+02:00", "2025-12-31T11:00:00+02:00", 1, "past")]
    [InlineData(End, Start, 1, "greater")]
    [InlineData("2026-06-15T08:00:00+03:00", "2026-06-15T12:01:00+03:00", 1, "four hours")]
    [InlineData("2026-06-15T07:59:00+03:00", "2026-06-15T09:00:00+03:00", 1, "08:00")]
    [InlineData("2026-06-15T19:00:00+03:00", "2026-06-15T20:01:00+03:00", 1, "20:00")]
    [InlineData("2026-06-15T19:00:00+03:00", "2026-06-16T08:00:00+03:00", 1, "same")]
    [InlineData("2026-01-15T05:00:00Z", "2026-01-15T06:00:00Z", 1, "08:00")]
    public async Task InvalidAvailabilityRequest_ReturnsProblemDetails(
        string? start, string? end, int? minCapacity, string detail)
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Search(client, start, end, minCapacity);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("application/problem+json", response.Content.Headers.ContentType?.ToString());
        Assert.Contains(detail, body);
    }

    [Fact]
    public async Task NonIntegerCapacity_ReturnsBadRequest()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await client.GetAsync(
            $"/api/rooms/available?startTime={Uri.EscapeDataString(Start)}" +
            $"&endTime={Uri.EscapeDataString(End)}&minCapacity=abc");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("minCapacity", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task CairoSummerOffsetAndInclusiveBoundaries_AreAccepted()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();

        var response = await Search(client, "2026-06-15T05:00:00Z",
            "2026-06-15T09:00:00Z", 20);
        var rooms = await response.Content.ReadFromJsonAsync<List<RoomResponseDto>>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(5, Assert.Single(rooms!).Id);
    }

    [Fact]
    public async Task CancellationRestoresAvailability_AndLaterBookingStillChecksConflict()
    {
        using var factory = new BookingApiFixture();
        using var client = factory.CreateHttpsClient();
        var initial = await (await Search(client, Start, End, 4))
            .Content.ReadFromJsonAsync<List<RoomResponseDto>>();
        Assert.Contains(initial!, room => room.Id == 1);

        var created = await Book(client, Start, End);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var booking = await created.Content.ReadFromJsonAsync<BookingResponseDto>();
        var unavailable = await (await Search(client, Start, End, 4))
            .Content.ReadFromJsonAsync<List<RoomResponseDto>>();
        Assert.DoesNotContain(unavailable!, room => room.Id == 1);

        var conflict = await Book(client, Start, End);
        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);

        Assert.Equal(HttpStatusCode.NoContent,
            (await client.DeleteAsync($"/api/bookings/{booking!.Id}")).StatusCode);
        var restored = await (await Search(client, Start, End, 4))
            .Content.ReadFromJsonAsync<List<RoomResponseDto>>();
        Assert.Contains(restored!, room => room.Id == 1);
    }

    private static Task<HttpResponseMessage> Book(
        HttpClient client, string start, string end, int roomId = 1) =>
        client.PostAsJsonAsync("/api/bookings", new CreateBookingRequestDto
        {
            RoomId = roomId, Title = "Planning", BookedBy = "Alex",
            StartTime = start, EndTime = end
        });

    private static Task<HttpResponseMessage> Search(
        HttpClient client, string? start, string? end, int? minCapacity)
    {
        var parameters = new List<string>();
        if (start is not null) parameters.Add($"startTime={Uri.EscapeDataString(start)}");
        if (end is not null) parameters.Add($"endTime={Uri.EscapeDataString(end)}");
        if (minCapacity is not null) parameters.Add($"minCapacity={minCapacity}");
        return client.GetAsync($"/api/rooms/available?{string.Join("&", parameters)}");
    }
}
