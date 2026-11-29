
require("dotenv").config();
const mongoose = require("mongoose");

async function connectAtlas() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("MongoDB Atlas Connected Successfully!");

        await mongoose.disconnect();
        console.log("Connection test completed!");
    } catch (error) {
        console.log("Connection Failed:", error.message);
    }
}

connectAtlas();
