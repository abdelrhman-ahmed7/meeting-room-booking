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
