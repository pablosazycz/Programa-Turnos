namespace Domain.Logic;

public class Result(bool isSuccess, string? errorMessage = null)
{
    public bool IsSuccess { get; } = isSuccess;
    public string? ErrorMessage { get; } = errorMessage;

    public static Result Success() => new(true);
    public static Result Failure(string error) => new(false, error);
}
