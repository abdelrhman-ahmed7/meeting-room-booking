using MeetingRoomBooking.Api.DTOs;
using MeetingRoomBooking.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace MeetingRoomBooking.Api.Controllers;

[ApiController]
[Route("api/rooms")]
public class RoomsController(IRoomService roomService, IBookingService bookingService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RoomResponseDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<RoomResponseDto>>> GetRooms(CancellationToken cancellationToken)
    {
        return Ok(await roomService.GetRoomsAsync(cancellationToken));
    }

    /// <summary>Find rooms available for a Cairo-local booking interval.</summary>
    /// <remarks>This search is informational; booking creation checks availability again.</remarks>
    [HttpGet("available")]
    [EndpointSummary("Find available rooms")]
    [EndpointDescription("Search by explicit-offset timestamps and positive minimum capacity. Results are informational and do not reserve a room.")]
    [ProducesResponseType(typeof(IReadOnlyList<RoomResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<RoomResponseDto>>> GetAvailableRooms(
        [FromQuery] string? startTime, [FromQuery] string? endTime,
        [FromQuery] int? minCapacity, CancellationToken cancellationToken)
    {
        return Ok(await roomService.GetAvailableRoomsAsync(
            startTime, endTime, minCapacity, cancellationToken));
    }

    [HttpGet("{id:int}/bookings")]
    [ProducesResponseType(typeof(IReadOnlyList<BookingResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<BookingResponseDto>>> GetBookings(
        int id, [FromQuery] string? date, CancellationToken cancellationToken)
    {
        return Ok(await bookingService.GetDailyBookingsAsync(id, date, cancellationToken));
    }
}
