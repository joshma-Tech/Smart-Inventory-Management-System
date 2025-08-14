1. First step is make an .env file in (Supplier-stock-receiving-service -> backend)
    PORT=3500
    DB_HOST=receiving-mysql
    DB_PORT=3306
    DB_USER=admin
    DB_PASSWORD=receivingservice^0279003311
    DB_NAME=sims_receiving_service

2. Make another .env file in (user-management-service -> user-backend)
    DB_HOST=user-mysql
    DB_PORT=3306
    DB_USER=admin
    DB_PASSWORD=usermanagementservice^0279003311
    DB_NAME=sims_user_service

3. Make another .env file in (auth-login-service -> backend)
    #Database connection (matches user-mysql config)
    USER_DB_HOST=user-mysql
    USER_DB_PORT=3306
    USER_DB_NAME=sims_user_service
    USER_DB_USER=admin
    USER_DB_PASSWORD=usermanagementservice^0279003311

    #Auth-related settings
    JWT_SECRET=supersecuretokenkey
    TOKEN_EXPIRY=3600

    #Server
    PORT=3000