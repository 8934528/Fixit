using Npgsql;

namespace Fixit.API.Configuration;

public static class EnvLoader
{
    public static void LoadDotEnvIfPresent(string contentRootPath)
    {
        var candidatePaths = new[]
        {
            Path.Combine(contentRootPath, ".env"),
            Path.Combine(contentRootPath, "..", ".env"),
            Path.Combine(contentRootPath, "..", "..", ".env")
        };

        foreach (var path in candidatePaths)
        {
            var fullPath = Path.GetFullPath(path);
            if (!File.Exists(fullPath))
            {
                continue;
            }

            foreach (var rawLine in File.ReadAllLines(fullPath))
            {
                var line = rawLine.Trim();
                if (string.IsNullOrWhiteSpace(line) || line.StartsWith('#'))
                {
                    continue;
                }

                var separatorIndex = line.IndexOf('=');
                if (separatorIndex <= 0)
                {
                    continue;
                }

                var key = line[..separatorIndex].Trim();
                var value = line[(separatorIndex + 1)..].Trim().Trim('"', '\'');

                if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
                {
                    Environment.SetEnvironmentVariable(key, value);
                }
            }

            break;
        }
    }

    public static (string ConnectionString, string JwtKey, string JwtIssuer, string JwtAudience) ValidateAndReadConfig()
    {
        var requiredKeys = new[]
        {
            "DB_HOST",
            "DB_PORT",
            "DB_DATABASE",
            "DB_USERNAME",
            "DB_PASSWORD",
            "JWT_KEY",
            "JWT_ISSUER",
            "JWT_AUDIENCE"
        };

        var missingKeys = requiredKeys
            .Where(k => string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(k)))
            .ToList();

        if (missingKeys.Count > 0)
        {
            throw new InvalidOperationException(
                $"Configuration Error: Missing required environment variables: {string.Join(", ", missingKeys)}. " +
                "Ensure a properly configured .env file or system environment variables are present.");
        }

        var jwtKey = Environment.GetEnvironmentVariable("JWT_KEY")!;
        if (jwtKey.Length < 32 || jwtKey.Contains("REPLACE_WITH", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Configuration Error: JWT_KEY must be at least 32 characters long and must not use placeholder values.");
        }

        var dbPassword = Environment.GetEnvironmentVariable("DB_PASSWORD")!;
        if (dbPassword.Contains("REPLACE_WITH", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Configuration Error: DB_PASSWORD must not use placeholder values.");
        }

        if (!int.TryParse(Environment.GetEnvironmentVariable("DB_PORT"), out var dbPort))
        {
            dbPort = 5432;
        }

        var connBuilder = new NpgsqlConnectionStringBuilder
        {
            Host = Environment.GetEnvironmentVariable("DB_HOST"),
            Port = dbPort,
            Database = Environment.GetEnvironmentVariable("DB_DATABASE"),
            Username = Environment.GetEnvironmentVariable("DB_USERNAME"),
            Password = dbPassword,
            Pooling = true
        };

        return (
            connBuilder.ConnectionString,
            jwtKey,
            Environment.GetEnvironmentVariable("JWT_ISSUER")!,
            Environment.GetEnvironmentVariable("JWT_AUDIENCE")!
        );
    }
}

