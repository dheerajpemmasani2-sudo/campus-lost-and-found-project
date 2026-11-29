
const { MongoClient } = require('mongodb');
require('dotenv').config();

const client = new MongoClient(process.env.MONGODB_URI);

async function connectDB() {
    try {
        await client.connect();
        console.log("MongoDB Atlas Connected Successfully");
        return client.db("lostfound");
    } catch (error) {
        console.log("MongoDB Connection Error:", error);
        throw error;
    }
}

module.exports = connectDB;
