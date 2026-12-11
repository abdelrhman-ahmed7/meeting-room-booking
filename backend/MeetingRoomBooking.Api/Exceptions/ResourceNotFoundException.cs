namespace MeetingRoomBooking.Api.Exceptions;

public sealed class ResourceNotFoundException(string message) : Exception(message) { }
