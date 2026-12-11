using Microsoft.AspNetCore.Diagnostics;

namespace MeetingRoomBooking.Api.Exceptions;

public class BusinessExceptionHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        var (status, title) = exception switch
        {
            RequestValidationException => (StatusCodes.Status400BadRequest, "Invalid request"),
            ResourceNotFoundException => (StatusCodes.Status404NotFound, "Not found"),
            BookingConflictException => (StatusCodes.Status409Conflict, "Booking conflict"),
            _ => (0, string.Empty)
        };

        if (status == 0)
        {
            return false;
        }

        await Results.Problem(
            statusCode: status,
            title: title,
            detail: exception.Message).ExecuteAsync(httpContext);
        return true;
    }
}
