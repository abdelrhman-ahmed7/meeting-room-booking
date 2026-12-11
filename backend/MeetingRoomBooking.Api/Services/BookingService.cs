using System.Globalization;
using MeetingRoomBooking.Api.Data;
using MeetingRoomBooking.Api.DTOs;
using MeetingRoomBooking.Api.Entities;
using MeetingRoomBooking.Api.Exceptions;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Api.Services;

public class BookingService(
    ApplicationDbContext dbContext,
    TimeProvider timeProvider,
    BusinessTimeZone businessTimeZone,
    SemaphoreSlim bookingWriteLock) : IBookingService
{
    public async Task<IReadOnlyList<BookingResponseDto>> GetDailyBookingsAsync(
        int roomId, string? date, CancellationToken cancellationToken)
    {
        if (roomId <= 0)
        {
            throw new RequestValidationException("RoomId must be greater than zero.");
        }

        if (string.IsNullOrWhiteSpace(date) ||
            !DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var businessDate) || businessDate == DateOnly.MaxValue)
        {
            throw new RequestValidationException("Date must use yyyy-MM-dd format.");
        }

        if (!await dbContext.Rooms.AsNoTracking()
                .AnyAsync(room => room.Id == roomId, cancellationToken))
        {
            throw new ResourceNotFoundException($"Room {roomId} was not found.");
        }

        var (startUtc, endUtc) = businessTimeZone.GetUtcDayRange(businessDate);
        return await dbContext.Bookings.AsNoTracking()
            .Where(booking => booking.RoomId == roomId &&
                booking.StartTime >= startUtc && booking.StartTime < endUtc)
            .OrderBy(booking => booking.StartTime)
            .ThenBy(booking => booking.Id)
            .Select(booking => new BookingResponseDto(
                booking.Id, booking.RoomId, booking.Title, booking.BookedBy,
                booking.StartTime, booking.EndTime, booking.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<BookingResponseDto> CreateBookingAsync(
        CreateBookingRequestDto? request, CancellationToken cancellationToken)
    {
        if (request is null)
        {
            throw new RequestValidationException("A booking request body is required.");
        }

        if (request.RoomId <= 0)
        {
            throw new RequestValidationException("RoomId must be greater than zero.");
        }

        var title = ValidateText(request.Title, "Title", 200);
        var bookedBy = ValidateText(request.BookedBy, "BookedBy", 254);
        var (startUtc, endUtc) = BookingTimeRules.ParseAndValidate(
            request.StartTime, request.EndTime, timeProvider, businessTimeZone);

        await bookingWriteLock.WaitAsync(cancellationToken);
        try
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

            if (!await dbContext.Rooms.AsNoTracking()
                    .AnyAsync(room => room.Id == request.RoomId, cancellationToken))
            {
                throw new ResourceNotFoundException($"Room {request.RoomId} was not found.");
            }

            var overlaps = await dbContext.Bookings.AsNoTracking()
                .AnyAsync(booking => booking.RoomId == request.RoomId &&
                    booking.StartTime < endUtc && booking.EndTime > startUtc,
                    cancellationToken);
            if (overlaps)
            {
                throw new BookingConflictException();
            }

            var booking = new Booking
            {
                RoomId = request.RoomId,
                Title = title,
                BookedBy = bookedBy,
                StartTime = startUtc,
                EndTime = endUtc,
                CreatedAt = timeProvider.GetUtcNow().UtcDateTime
            };

            dbContext.Bookings.Add(booking);
            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return ToResponse(booking);
        }
        finally
        {
            bookingWriteLock.Release();
        }
    }

    public async Task DeleteBookingAsync(int id, CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            throw new RequestValidationException("Booking id must be greater than zero.");
        }

        await bookingWriteLock.WaitAsync(cancellationToken);
        try
        {
            var booking = await dbContext.Bookings.FindAsync([id], cancellationToken);
            if (booking is null)
            {
                throw new ResourceNotFoundException($"Booking {id} was not found.");
            }

            dbContext.Bookings.Remove(booking);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        finally
        {
            bookingWriteLock.Release();
        }
    }

    private static string ValidateText(string? value, string field, int maximumLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new RequestValidationException($"{field} is required.");
        }

        var trimmed = value.Trim();
        if (trimmed.Length > maximumLength)
        {
            throw new RequestValidationException($"{field} cannot exceed {maximumLength} characters.");
        }

        return trimmed;
    }

    private static BookingResponseDto ToResponse(Booking booking) => new(
        booking.Id, booking.RoomId, booking.Title, booking.BookedBy,
        booking.StartTime, booking.EndTime, booking.CreatedAt);
}
