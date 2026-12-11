using MeetingRoomBooking.Api.Data;
using MeetingRoomBooking.Api.Entities;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Tests;

public class BookingTimestampTests
{
    [Fact]
    public async Task BookingTimestamps_RoundTripAsUtc()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(connection)
            .Options;

        var startTime = new DateTime(2026, 12, 11, 10, 0, 0, DateTimeKind.Utc);
        var endTime = startTime.AddHours(1);
        var createdAt = startTime.AddMinutes(-5);

        await using (var writeContext = new ApplicationDbContext(options))
        {
            await writeContext.Database.MigrateAsync();
            Assert.Equal(5, await writeContext.Rooms.CountAsync());
            Assert.Equal(0, await writeContext.Bookings.CountAsync());

            writeContext.Bookings.Add(new Booking
            {
                RoomId = 1,
                Title = "UTC persistence test",
                BookedBy = "Alex",
                StartTime = startTime,
                EndTime = endTime,
                CreatedAt = createdAt
            });
            await writeContext.SaveChangesAsync();
        }

        await using var readContext = new ApplicationDbContext(options);
        var booking = await readContext.Bookings.SingleAsync();

        Assert.Equal(startTime, booking.StartTime);
        Assert.Equal(endTime, booking.EndTime);
        Assert.Equal(createdAt, booking.CreatedAt);
        Assert.Equal(DateTimeKind.Utc, booking.StartTime.Kind);
        Assert.Equal(DateTimeKind.Utc, booking.EndTime.Kind);
        Assert.Equal(DateTimeKind.Utc, booking.CreatedAt.Kind);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT typeof(StartTime) FROM Bookings";
        Assert.Equal("integer", await command.ExecuteScalarAsync());
    }

    [Fact]
    public void BookingTimestamps_RejectNonUtcValues()
    {
        var utc = new DateTime(2026, 12, 11, 10, 0, 0, DateTimeKind.Utc);

        Assert.Throws<ArgumentException>(() => new Booking
        {
            RoomId = 1,
            Title = "Invalid timestamp test",
            BookedBy = "alex@example.com",
            StartTime = DateTime.SpecifyKind(utc, DateTimeKind.Unspecified),
            EndTime = utc.AddHours(1),
            CreatedAt = utc
        });
    }
}
