# Architecture

Web and Flutter clients call one Express API. JWT middleware authenticates each request. PostgreSQL stores users, conversations and messages. Queries scope records to the authenticated user. The server calls the Responses API; provider credentials never reach client code.

Production requirements: HTTPS, long random JWT secret, private invitation code, managed secrets, restricted CORS, backups, restore drills, monitoring and security testing.
