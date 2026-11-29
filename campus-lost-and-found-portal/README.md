# Campus Lost and Found Portal

A beginner-friendly full-stack project using HTML, CSS, JavaScript, Node.js, Express and MongoDB.

## Features
- Student registration and login (passwords are hashed).
- Post lost or found items with an optional image.
- Browse, search and filter item reports.
- Submit claims with identifying details.
- Admin claim review endpoints and dashboard area.
- MongoDB storage.

## Requirements
- Node.js and npm
- MongoDB Community Server running locally, or a MongoDB Atlas connection string
- VS Code (recommended)

## Setup in VS Code (Windows PowerShell)

1. Extract the ZIP file.
2. Open the extracted `campus-lost-and-found-portal` folder in VS Code.
3. Open Terminal → New Terminal.
4. Install packages:

   ```bash
   npm install
   ```

5. Create your environment file by copying `.env.example` and naming the copy `.env`.
6. Open `.env`. For local MongoDB, keep:

   ```env
   PORT=3000
   MONGODB_URI=mongodb://127.0.0.1:27017/campus_lost_found
   JWT_SECRET=replace_this_with_a_long_random_secret
   ```

   Make sure MongoDB is running. If you use MongoDB Atlas, replace `MONGODB_URI` with your Atlas connection string.

7. Start the server:

   ```bash
   npm start
   ```

8. Open this address in your browser:

   `http://localhost:3000`

Keep the terminal open while using the website. Stop the server with Ctrl+C.

## First test
1. Create a student account.
2. Log in.
3. Click **Report an item** and post a sample lost/found item.
4. Search for the item in Browse Items.
5. Create a second student account to test submitting a claim.

## Create an admin account

For safety, public registration always creates a student account. To promote your own account to admin for a class project:

1. Register normally through the website.
2. Open MongoDB Compass and connect to `mongodb://127.0.0.1:27017`.
3. Open database `campus_lost_found`, collection `users`.
4. Find your user document by email.
5. Change its `role` value from `"student"` to `"admin"` and save.
6. Log out and log back in so the new role is included in your login token.

The admin area will then show claims with Approve and Reject actions.

## Important notes
- This is a learning/demo project, not a production-ready system.
- Do not publish your `.env` file or share your JWT secret.
- Uploaded images are stored in the local `uploads` folder.
- The admin role must be assigned manually in MongoDB Compass. Do not add a public admin registration option.
- The starter UI uses Google Fonts; if you are offline, it falls back to system fonts.
