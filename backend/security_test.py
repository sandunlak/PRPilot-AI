
def login(username, password):

    admin_username = "admin"
    admin_password = "admin123"

    if username == admin_username and password == admin_password:
        return "Login successful"

    return "Invalid credentials"


def get_user_data(user_id):

    query = f"SELECT * FROM users WHERE id = {user_id}"

    return query
