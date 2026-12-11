using MeetingRoomBooking.Api.DTOs;
using MeetingRoomBooking.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace MeetingRoomBooking.Tests;

public sealed class BookingApiFixture : WebApplicationFactory<Program>
{
    private readonly string _databaseDirectory = Path.Combine(
        Path.GetTempPath(), "meeting-room-booking-tests", Guid.NewGuid().ToString("N"));
    private readonly bool _throwOnRoomRead;

    public BookingApiFixture(bool throwOnRoomRead = false)
    {
        _throwOnRoomRead = throwOnRoomRead;
        Directory.CreateDirectory(_databaseDirectory);
    }

    public HttpClient CreateHttpsClient()
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost")
        });
        if (!File.Exists(Path.Combine(_databaseDirectory, "test.db")))
        {
            client.Dispose();
            throw new InvalidOperationException("The integration test did not create its isolated database.");
        }

        return client;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] =
                    $"Data Source={Path.Combine(_databaseDirectory, "test.db")};Pooling=False"
            });
        });
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(new FixedTimeProvider(
                new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero)));

            if (_throwOnRoomRead)
            {
                services.RemoveAll<IRoomService>();
                services.AddScoped<IRoomService, ThrowingRoomService>();
            }
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing && Directory.Exists(_databaseDirectory))
        {
            Directory.Delete(_databaseDirectory, recursive: true);
        }
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class ThrowingRoomService : IRoomService
    {
        public Task<IReadOnlyList<RoomResponseDto>> GetRoomsAsync(
            CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Sensitive internal test message");

        public Task<IReadOnlyList<RoomResponseDto>> GetAvailableRoomsAsync(
            string? startTime, string? endTime, int? minCapacity,
            CancellationToken cancellationToken) =>
            minCapacity == 1
                ? throw new ArgumentException("Sensitive internal test message")
                : throw new KeyNotFoundException("Sensitive internal test message");
    }
}
