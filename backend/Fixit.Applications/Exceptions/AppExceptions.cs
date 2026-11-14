namespace Fixit.Applications.Exceptions;

public class AppValidationException : Exception
{
    public IReadOnlyList<string> Errors { get; }

    public AppValidationException(string message, IEnumerable<string>? errors = null) : base(message)
    {
        Errors = errors?.ToList() ?? [message];
    }
}

public class NotFoundException(string message) : Exception(message);

public class ForbiddenAccessException(string message) : Exception(message);

public class UnauthorizedAppException(string message) : Exception(message);

public class ConflictException(string message) : Exception(message);

