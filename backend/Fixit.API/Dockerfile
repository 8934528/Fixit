FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["backend/Fixit.Domain/Fixit.Domain.csproj", "backend/Fixit.Domain/"]
COPY ["backend/Fixit.Shared/Fixit.Shared.csproj", "backend/Fixit.Shared/"]
COPY ["backend/Fixit.Applications/Fixit.Applications.csproj", "backend/Fixit.Applications/"]
COPY ["backend/Fixit.Infrastructure/Fixit.Infrastructure.csproj", "backend/Fixit.Infrastructure/"]
COPY ["backend/Fixit.API/Fixit.API.csproj", "backend/Fixit.API/"]

RUN dotnet restore "backend/Fixit.API/Fixit.API.csproj"

COPY backend/ backend/
WORKDIR "/src/backend/Fixit.API"
RUN dotnet publish "Fixit.API.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
RUN mkdir -p /var/lib/fixit/uploads
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "Fixit.API.dll"]

